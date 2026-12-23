import { notFound, redirect } from "next/navigation";
import { sections, type Section } from "@/features/admin/model";
import { AdminDashboard } from "@/features/admin/AdminDashboard";

export default async function Page({
  params,
}: {
  params: Promise<{ section?: string[] }>;
}) {
  const { section = [] } = await params;
  if (section.length === 2 && section[0] === "invitations") return null;
  if (section.length > 1) notFound();
  const key = section[0] ?? "overview";
  if (key === "dashboard" || key === "login") redirect("/admin");
  if (!Object.hasOwn(sections, key)) notFound();
  return <AdminDashboard key={key} section={key as Section} />;
}
