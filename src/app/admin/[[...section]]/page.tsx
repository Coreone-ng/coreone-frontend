import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import {
  canView,
  href,
  navigation,
  sections,
  type Section,
} from "@/features/admin/model";
import { verifyStaff } from "@/features/admin/server";
import { AdminDashboard } from "@/features/admin/AdminDashboard";
import {
  StaffSession,
  StaffLogin,
  SessionRecovery,
} from "@/features/admin/Session";

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ section?: string[] }>;
  searchParams: Promise<{ logout?: string }>;
}) {
  const { section = [] } = await params;
  if (section.length === 1 && section[0] === "login")
    return (
      <StaffLogin
        logoutFailed={(await searchParams).logout === "unconfirmed"}
      />
    );
  if (
    section.length === 2 &&
    section[0] === "invitations" &&
    /^[\w.~-]{1,2048}$/.test(section[1])
  )
    return <StaffLogin invite={section[1]} />;
  if (section.length > 1) notFound();
  const key =
    section[0] === "dashboard" ? "overview" : (section[0] ?? "overview");
  if (!Object.hasOwn(sections, key)) notFound();

  const profile = await verifyStaff(await cookies());
  if (profile === "denied") notFound();
  if (typeof profile === "string")
    return <SessionRecovery renew={profile === "renew"} />;
  const page = key as Section;
  const hasAccess = (target: Section) =>
    canView(target, (p) => profile.permissions.includes("platform." + p));
  const preview =
    process.env.NODE_ENV === "development" &&
    process.env.COREONE_ADMIN_PREVIEW === "true";
  if (preview && profile.role === "Platform Administrator")
    return <AdminDashboard key={page} section={page} />;
  if (!hasAccess(page)) {
    if (section.length === 0) {
      const first = navigation.flatMap((group) => group.pages).find(hasAccess);
      if (first) redirect(href(first));
    }
    notFound();
  }
  if (section[0] === "dashboard") redirect("/admin");
  return (
    <StaffSession profile={profile}>
      <AdminDashboard key={page} section={page} />
    </StaffSession>
  );
}
