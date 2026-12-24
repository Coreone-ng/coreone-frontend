import { NextRequest, NextResponse } from "next/server.js";

const routes: Record<string, RegExp> = {
  GET: /^(auth\/me|audit-logs|businesses(?:\/[\da-f-]{36})?|overview|payments|plans|roles|staff|system-health)$/i,
  POST: /^(auth\/(?:login(?:\/totp)?|logout|refresh|totp\/(?:setup|enable)|invitations\/accept)|plans|staff|businesses\/[\da-f-]{36}\/(?:reactivate|suspend)|subscription-invoices\/[\da-f-]{36}\/confirm-transfer)$/i,
  PATCH:
    /^(?:(?:plans|staff)\/[\da-f-]{36}|roles\/[\da-f-]{36}\/permissions)$/i,
};
const names = {
  access: "coreone_staff_access",
  refresh: "coreone_staff_refresh",
  challenge: "coreone_staff_challenge",
};
const headers = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};
const adminBase = () =>
  (
    process.env.COREONE_API_BASE_URL ||
    "https://coreone-backend-kydi.onrender.com"
  ).replace(/\/$/, "") + "/admin/v1/";

type StaffCookies = { get: (name: string) => { value: string } | undefined };
export async function verifyStaff(cookies: StaffCookies) {
  const access = cookies.get(names.access)?.value;
  const missing = cookies.get(names.refresh)?.value ? "renew" : "denied";
  if (!access) return missing;
  try {
    const response = await fetch(adminBase() + "auth/me", {
      headers: { Authorization: "Bearer " + access },
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(45000),
    });
    if (response.status === 401) return missing;
    if (response.status === 403) return "denied";
    if (!response.ok) return "unavailable";
    const { id, email, full_name, role, permissions } = await response.json();
    if (
      typeof id !== "string" ||
      !id ||
      typeof email !== "string" ||
      !email ||
      typeof role !== "string" ||
      !role ||
      !Array.isArray(permissions) ||
      !permissions.every((p) => typeof p === "string")
    )
      return "denied";
    return {
      id,
      email,
      name: String(full_name || email),
      role,
      permissions: permissions as string[],
    };
  } catch {
    return "unavailable";
  }
}
export async function handleAdmin(req: NextRequest, parts: string[]) {
  const method = req.method,
    path = parts.join("/");
  const reply = (body: unknown, status = 200) =>
    NextResponse.json(body, { status, headers });
  const fail = (message: string, status: number) => reply({ message }, status);
  if (
    !routes[method]?.test(path) ||
    parts.some((part) => part.includes("/") || part !== part.toLowerCase())
  )
    return fail("Not found.", 404);
  const secure =
    req.nextUrl.protocol === "https:" ||
    req.headers.get("x-forwarded-proto") === "https";
  if (
    method !== "GET" &&
    req.headers.get("origin") !==
      (secure ? "https://" : "http://") + req.headers.get("host")
  )
    return fail("Please use this site to submit the request.", 403);
  const get = (key: keyof typeof names) => req.cookies.get(names[key])?.value;
  const set = (
    res: NextResponse,
    key: keyof typeof names,
    value: string,
    maxAge?: number,
  ) =>
    res.cookies.set(names[key], value, {
      path: "/admin",
      httpOnly: true,
      secure,
      sameSite: "strict",
      maxAge,
    });
  function clear(res: NextResponse) {
    for (const key of ["access", "refresh", "challenge"] as const)
      set(res, key, "", 0);
    return res;
  }
  const logout = path === "auth/logout",
    refresh = path === "auth/refresh",
    login = path === "auth/login" || path === "auth/login/totp";
  const access = get("access"),
    refreshToken = get("refresh");
  const upstream: Record<string, string> = {};
  const expired = () => fail("Please sign in to CoreOne Admin.", 401);
  if (!path.startsWith("auth/") || path === "auth/me" || logout) {
    if (!access && !logout) return expired();
    if (access) upstream.Authorization = "Bearer " + access;
  }
  if (refresh || logout) {
    if (!refreshToken && !logout) return expired();
    if (refreshToken) upstream.Cookie = names.refresh + "=" + refreshToken;
  }
  let dest = path,
    body: string | undefined;
  if (method !== "GET" && !logout && !refresh) {
    if (req.headers.get("content-type")?.split(";")[0] !== "application/json")
      return fail("JSON required.", 415);
    const raw = await req.text();
    if (raw.length > 131072) return fail("Request too large.", 413);
    let fields;
    try {
      fields = JSON.parse(raw);
    } catch {
      return fail("Invalid request.", 400);
    }
    if (!fields || Array.isArray(fields) || typeof fields !== "object")
      return fail("Invalid request.", 400);
    if (path === "auth/invitations/accept") {
      if (
        typeof fields.token !== "string" ||
        !/^[\w.~-]{1,2048}$/.test(fields.token) ||
        /^\.+$/.test(fields.token)
      )
        return fail("Invalid invitation link.", 400);
      dest = "auth/invitations/" + fields.token + "/accept";
      fields = { password: fields.password };
    }
    if (path === "auth/login/totp") {
      const challenge_id = get("challenge");
      if (!challenge_id)
        return fail("Sign-in expired. Please start again.", 401);
      fields = { challenge_id, code: fields.code };
    }
    body = JSON.stringify(fields);
    upstream["Content-Type"] = "application/json";
  }
  const url = new URL(adminBase() + dest);
  if (method === "GET")
    for (const [key, value] of req.nextUrl.searchParams) {
      if (
        (path === "businesses" && key === "search") ||
        (["payments", "businesses"].includes(path) && key === "status") ||
        (["staff", "businesses", "payments", "audit-logs"].includes(path) &&
          key === "limit" &&
          /^(?:[1-9]\d?|100)$/.test(value))
      )
        url.searchParams.set(key, value);
    }
  try {
    const result = await fetch(url, {
      method,
      body,
      headers: upstream,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(45000),
    });
    if (logout)
      return clear(
        result.ok || result.status === 401
          ? reply({})
          : fail(
              "Signed out locally. Server revocation could not be confirmed.",
              502,
            ),
      );
    const raw = await result.text();
    let data;
    try {
      data = raw ? JSON.parse(raw) : {};
    } catch {
      return fail("Unexpected server response.", 502);
    }
    if (!result.ok) {
      const message =
        [data?.detail, data?.message, data?.title].find(
          (x) => typeof x === "string",
        ) || "Request failed. Please try again.";
      const res = fail(message, result.status);
      return refresh && [401, 403].includes(result.status) ? clear(res) : res;
    }
    if (login || refresh) {
      if (
        login &&
        data?.totp_required === true &&
        typeof data.challenge_id === "string"
      ) {
        const res = clear(reply({ totp_required: true }));
        set(res, "challenge", data.challenge_id, 600);
        return res;
      }
      const session = refresh ? data : data?.session;
      if (!session?.access_token || typeof session.access_token !== "string")
        return fail("Unable to establish a staff session.", 502);
      const res = reply({ totp_required: false });
      if (login) clear(res);
      set(
        res,
        "access",
        session.access_token,
        Number(session.expires_in) || 900,
      );
      for (const header of result.headers.getSetCookie()) {
        const match = /^coreone_staff_refresh=([^;]+)/i.exec(header);
        if (!match) continue;
        const age = /max-age=(\d+)/i.exec(header);
        const expires = /expires=([^;]+)/i.exec(header);
        const seconds = age
          ? Number(age[1])
          : expires
            ? Math.floor((Date.parse(expires[1]) - Date.now()) / 1000)
            : undefined;
        set(res, "refresh", match[1], seconds);
      }
      return res;
    }
    return reply(data ?? {}, result.status === 204 ? 200 : result.status);
  } catch {
    return logout
      ? clear(
          fail(
            "Signed out locally. Server revocation could not be confirmed.",
            502,
          ),
        )
      : fail("CoreOne is unavailable. Please try again.", 502);
  }
}
