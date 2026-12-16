import { InvitationPage } from "@/features/auth/InvitationPage";

export const metadata = {
  title: "Team invitation | CoreOne",
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};

export default async function Page({
  params,
}: {
  params: Promise<{ token_id: string }>;
}) {
  const { token_id } = await params;
  return <InvitationPage key={token_id} token={token_id} />;
}
