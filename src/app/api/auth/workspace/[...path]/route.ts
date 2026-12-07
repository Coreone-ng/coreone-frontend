import type { NextRequest } from "next/server";
import { handleWorkspace } from "@/features/workspace/server";
export const runtime = "nodejs";
async function handler(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  return handleWorkspace(request, (await context.params).path);
}
export {
  handler as GET,
  handler as POST,
  handler as PATCH,
  handler as PUT,
  handler as DELETE,
};
