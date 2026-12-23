import type { NextRequest } from "next/server";
import { handleAdmin } from "@/features/admin/server";

async function handler(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  return handleAdmin(request, (await context.params).path);
}
export { handler as GET, handler as POST, handler as PATCH };
