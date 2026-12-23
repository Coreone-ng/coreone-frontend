import { AdminPreview } from "@/features/admin/Preview";
import { StaffSession } from "@/features/admin/Session";
export const metadata = {
  title: "Admin | CoreOne",
  robots: { index: false, follow: false },
};
export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (
    process.env.NODE_ENV === "development" &&
    process.env.COREONE_ADMIN_PREVIEW === "true"
  )
    return <AdminPreview>{children}</AdminPreview>;
  return (
    <StaffSession>
      <AdminPreview live>{children}</AdminPreview>
    </StaffSession>
  );
}
