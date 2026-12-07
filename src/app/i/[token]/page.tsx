import { notFound } from "next/navigation";
import { PublicInvoice } from "@/features/workspace/PublicInvoice";
export const metadata = {
  title: "Shared invoice | CoreOne",
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};
export default async function Page({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  if (!/^[A-Za-z0-9._~-]{20,200}$/.test(token)) notFound();
  return <PublicInvoice token={token} />;
}
