import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import AdminLayout from "@/components/admin/AdminLayout";
import NavigationClient from "@/components/admin/NavigationClient";
import { prisma } from "@/lib/prisma";
import { glowOpen } from "@/lib/glow/settings";
import { loadGlow } from "@/lib/glow/server";
import { headerForm } from "@/lib/header-links-server";
import { getLinkTargets } from "@/lib/link-targets";

export const dynamic = "force-dynamic";
export const metadata = { title: "Header Navigation" };

export default async function NavigationAdminPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/admin/login");
  const [form, targets, glow, bundles] = await Promise.all([headerForm(), getLinkTargets(), loadGlow(), prisma.bundle.count({ where: { isActive: true } })]);
  const closed = [...(glowOpen(glow) ? [] : ["/spin"]), ...(bundles > 0 ? [] : ["/bundles"])];
  return <AdminLayout><NavigationClient {...form} targets={targets} closed={closed} /></AdminLayout>;
}
