import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import AdminLayout from "@/components/admin/AdminLayout";
import GlowClient from "@/components/admin/GlowClient";
import { glowCatalog, loadGlow } from "@/lib/glow/server";

export const dynamic = "force-dynamic";
export const metadata = { title: "Spin Your Glow" };

export default async function GlowAdminPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/admin/login");
  const [settings, catalog] = await Promise.all([loadGlow(), glowCatalog()]);
  return <AdminLayout><GlowClient settings={settings} {...catalog} /></AdminLayout>;
}
