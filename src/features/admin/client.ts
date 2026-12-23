export type Json = Record<string, unknown>;
export class StaffError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}
async function request(
  path: string,
  body?: Json,
  method = body ? "POST" : "GET",
): Promise<Json> {
  const res = await fetch("/api/admin/" + path, {
    method,
    cache: "no-store",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data)
    throw new StaffError(
      data?.message || "Unable to complete your request.",
      res.status,
    );
  return data;
}
let rotating: Promise<Json> | undefined;
let revision = 0;
async function rotate() {
  rotating ??= request("auth/refresh", {})
    .then((data) => {
      revision++;
      return data;
    })
    .catch((error) => {
      if (error instanceof StaffError && [401, 403].includes(error.status))
        window.dispatchEvent(new Event("staff-expired"));
      throw error;
    })
    .finally(() => {
      rotating = undefined;
    });
  await rotating;
}
export async function admin(path: string, body?: Json, method?: string) {
  if (path.startsWith("auth/") && path !== "auth/me") {
    if (path === "auth/logout") await rotating?.catch(() => undefined);
    return request(path, body, method);
  }
  if (rotating) await rotating;
  const sentAt = revision;
  try {
    return await request(path, body, method);
  } catch (error) {
    if (!(error instanceof StaffError && error.status === 401)) throw error;
    // Several overview widgets may observe the same expired access token.
    if (sentAt === revision) await rotate();
    try {
      return await request(path, body, method);
    } catch (failure) {
      if (failure instanceof StaffError && failure.status === 401)
        window.dispatchEvent(new Event("staff-expired"));
      throw failure;
    }
  }
}
export const message = (error: unknown) =>
  error instanceof Error ? error.message : "Unable to complete your request.";
