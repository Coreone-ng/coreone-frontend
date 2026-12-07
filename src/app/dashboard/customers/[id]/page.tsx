import { Suspense } from "react";
import { LiveContactDetails } from "@/features/workspace/LiveContacts";
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <Suspense fallback={<p>Loading customer…</p>}>
      <LiveContactDetails id={id} />
    </Suspense>
  );
}
