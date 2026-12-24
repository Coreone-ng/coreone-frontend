import { AdminPreview } from "@/features/admin/Preview";

export const metadata = {
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const preview =
    process.env.NODE_ENV === "development" &&
    process.env.COREONE_ADMIN_PREVIEW === "true";
  return <AdminPreview live={!preview}>{children}</AdminPreview>;
}
