import { NextRequest, NextResponse } from "next/server";
export const dynamic = "force-dynamic";
async function handle(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  const { path } = await context.params;
  const [token, action] = path;
  const headers = {
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
  };
  const reply = (message: string, status: number) =>
    NextResponse.json({ message }, { status, headers });
  if (
    !/^[A-Za-z0-9._~-]{20,200}$/.test(token || "") ||
    path.length > 2 ||
    !(
      (request.method === "GET" && (!action || action === "pdf")) ||
      (request.method === "POST" && action === "pay")
    )
  )
    return reply("Invoice not found.", 404);
  if (request.method === "POST") {
    const protocol =
      request.nextUrl.protocol === "https:" ||
      request.headers.get("x-forwarded-proto") === "https"
        ? "https"
        : "http";
    if (
      request.headers.get("origin") !==
      `${protocol}://${request.headers.get("host")}`
    )
      return reply("This request must come from this site.", 403);
  }
  try {
    let body: string | undefined;
    if (request.method === "POST") {
      const raw = await request.text();
      if (raw.length > 1000) return reply("Request too large.", 413);
      const data = raw ? JSON.parse(raw) : {};
      if (
        !data ||
        typeof data !== "object" ||
        Array.isArray(data) ||
        (data.email !== undefined && typeof data.email !== "string")
      )
        return reply("Enter a valid email address.", 400);
      body = JSON.stringify(data.email ? { email: data.email } : {});
    }
    // Public invoice requests deliberately carry no cookies or authorization header.
    const response = await fetch(
      `${(process.env.COREONE_API_BASE_URL || "https://coreone-backend-kydi.onrender.com").replace(/\/$/, "")}/v1/public/invoices/${token}${action ? `/${action}` : ""}`,
      {
        method: request.method,
        headers: { "Content-Type": "application/json" },
        body,
        cache: "no-store",
        signal: AbortSignal.timeout(45000),
      },
    );
    if (!response.ok) {
      await response.body?.cancel();
      return reply(
        response.status === 404
          ? "This invoice link is invalid or unavailable."
          : response.status === 422
            ? "Online payment is unavailable for this invoice."
            : response.status === 429
              ? "Too many requests. Please wait and try again."
              : "Could not load the invoice. Please try again.",
        response.status,
      );
    }
    if (action === "pdf") {
      if (!response.headers.get("content-type")?.startsWith("application/pdf"))
        return reply("The service did not return a PDF.", 502);
      return new NextResponse(response.body, {
        headers: {
          ...headers,
          "Content-Type": "application/pdf",
          "Content-Disposition": "attachment; filename=invoice.pdf",
        },
      });
    }
    return NextResponse.json(await response.json(), {
      status: response.status,
      headers,
    });
  } catch (error) {
    return reply(
      error instanceof SyntaxError
        ? "Invalid data received."
        : "Could not reach CoreOne. Please try again.",
      error instanceof SyntaxError ? 502 : 503,
    );
  }
}
export const GET = handle;
export const POST = handle;
