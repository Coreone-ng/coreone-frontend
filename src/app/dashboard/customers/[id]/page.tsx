import { Loading } from "@/components/ui/Loading/Loading";
import { Suspense } from "react";
import { LiveContactDetails } from "@/features/workspace/LiveContacts";
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <Suspense fallback={<Loading variant="details" label="Loading customer" />}>
      <LiveContactDetails id={id} />
    </Suspense>
  );
}
