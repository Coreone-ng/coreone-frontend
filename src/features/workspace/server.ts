import { NextRequest, NextResponse } from "next/server";
import { workspaceRoute } from "./model";
export async function handleWorkspace(request: NextRequest, parts: string[]) {
  const headers = {
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  };
  const reply = (body: unknown, status = 200) =>
    NextResponse.json(body, { status, headers });
  const path = workspaceRoute(parts, request.method);
  if (!path) return reply({ message: "Not found." }, 404);
  if (request.method !== "GET") {
    const protocol =
      request.nextUrl.protocol === "https:" ||
      request.headers.get("x-forwarded-proto") === "https"
        ? "https"
        : "http";
    if (
      request.headers.get("origin") !==
      `${protocol}://${request.headers.get("host")}`
    )
      return reply({ message: "This request must come from this site." }, 403);
  }
  const token = request.cookies.get("coreone_access")?.value;
  if (!token)
    return reply(
      { message: "Your session has expired. Please sign in again." },
      401,
    );
  try {
    let raw: string | undefined;
    if (["POST", "PATCH", "PUT"].includes(request.method)) {
      raw = await request.text();
      if (raw.length > 262144)
        return reply({ message: "The request is too large." }, 413);
      if (raw) {
        try {
          const body = JSON.parse(raw);
          if (!body || Array.isArray(body) || typeof body !== "object")
            return reply({ message: "Invalid request body." }, 400);
        } catch {
          return reply({ message: "Invalid JSON request body." }, 400);
        }
      }
    }
    const url = new URL(
      (
        process.env.COREONE_API_BASE_URL ||
        "https://coreone-backend-kydi.onrender.com"
      ).replace(/\/$/, "") + path,
    );
    const allowed = new Set([
      "type",
      "search",
      "include_archived",
      "status",
      "source_type",
      "from",
      "to",
      "account_id",
      "limit",
      "cursor",
      "as_of",
      "contact_id",
      "country",
      "has_balance",
      "issue_from",
      "issue_to",
      "due_from",
      "due_to",
      "bill_from",
      "bill_to",
      "invoice_id",
      "bill_id",
      "direction",
      "method",
      "include_void",
      "category_id",
      "payment_account_id",
      "owner_type",
      "owner_id",
      "archived",
      "kind",
    ]);
    for (const [key, value] of request.nextUrl.searchParams)
      if (allowed.has(key)) url.searchParams.set(key, value);
    const upstreamHeaders: Record<string, string> = {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    };
    const key = request.headers.get("idempotency-key");
    if (key) {
      if (!/^[A-Za-z0-9_.:-]{1,100}$/.test(key))
        return reply({ message: "Invalid request key." }, 400);
      upstreamHeaders["Idempotency-Key"] = key;
    }
    const result = await fetch(url, {
      method: request.method,
      headers: upstreamHeaders,
      body: raw || undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(45000),
    });
    if (result.status === 204) {
      const res = new NextResponse(null, { status: 204, headers });
      if (request.method === "DELETE" && parts.join("/") === "me/sessions") {
        for (const name of [
          "coreone_access",
          "coreone_refresh",
          "coreone_next",
        ])
          res.cookies.set(name, "", {
            httpOnly: true,
            sameSite: "lax",
            secure: request.nextUrl.protocol === "https:",
            path: "/api/auth",
            maxAge: 0,
          });
      }
      return res;
    }
    if (result.ok && /\/invoices\/[^/]+\/pdf$/.test(path)) {
      if (!result.headers.get("content-type")?.startsWith("application/pdf"))
        return reply(
          {
            message:
              "We couldn’t download the invoice as a PDF. Please try again.",
          },
          502,
        );
      return new NextResponse(result.body, {
        status: result.status,
        headers: {
          ...headers,
          "Content-Type": "application/pdf",
          "Content-Disposition": "attachment; filename=coreone-invoice.pdf",
        },
      });
    }
    const data = await result.json();
    if (!result.ok) {
      const messages: Record<string, string> = {
        "contact.has_balance":
          "This contact has an outstanding balance and cannot be deleted.",
        "payment.payout_account_required":
          "Set up a payout account in Bank Integrations before creating online checkout.",
        "ledger.unbalanced": "Debits and credits must balance before posting.",
        "ledger.period_locked": "This date is in a locked accounting period.",
        "ledger.not_draft":
          "This journal is no longer a draft. Reload before continuing.",
        "ledger.reverse_via_source":
          "Reverse this entry through its original source document.",
        "auth.invalid_credentials": "The current password is incorrect.",
        "auth.otp_invalid": "The authenticator code is incorrect.",
        "auth.otp_expired": "The authenticator code expired. Use a new code.",
      };
      const fields: Record<string, string> = {};
      if (Array.isArray(data.errors))
        for (const error of data.errors)
          if (
            typeof error.field === "string" &&
            typeof error.message === "string"
          )
            fields[error.field] = error.message;
      return reply(
        {
          message:
            messages[data.code] ||
            (result.status === 401
              ? "Your session has expired. Please sign in again."
              : result.status === 404
                ? "This item is unavailable. Refresh the page or contact your administrator."
                : result.status === 403
                  ? "You don’t have permission to perform this action in this business."
                  : result.status === 409
                    ? "This record changed or conflicts with another record. Reload and try again."
                    : result.status === 429
                      ? "Too many requests. Please wait before trying again."
                      : result.status === 422
                        ? "Check the fields and try again."
                        : "CoreOne could not complete the request. Please try again."),
          code: data.code,
          errors: fields,
          retry_after: data.retry_after,
        },
        result.status,
      );
    }
    return reply(data, result.status);
  } catch (error) {
    return reply(
      {
        message:
          error instanceof SyntaxError
            ? "We couldn’t confirm the result. Refresh the page before trying again."
            : "We couldn’t reach CoreOne. Please retry. If you submitted a change, reload its records before retrying.",
      },
      error instanceof SyntaxError ? 502 : 503,
    );
  }
}
