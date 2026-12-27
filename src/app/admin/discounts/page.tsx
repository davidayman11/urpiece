import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { coverImage, parseImgs } from "@/lib/product-images";
import AdminLayout from "@/components/admin/AdminLayout";
import DiscountsClient from "@/components/admin/DiscountsClient";

export const dynamic = "force-dynamic";

export const metadata = { title: "Discounts" };

export default async function DiscountsPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/admin/login");
  const [settings, rules, activePromos, salesCount, giftVariants] = await Promise.all([
    prisma.paymentSettings.findFirst(),
    prisma.discountRule.findMany({ orderBy: { minAmount: "asc" } }),
    prisma.promoCode.count({ where: { isActive: true } }),
    prisma.product.count({ where: { salePercent: { gt: 0 } } }),
    prisma.variant.findMany({ where: { isActive: true, product: { isActive: true } }, include: { product: { select: { name: true, images: true } } }, orderBy: { product: { name: "asc" } } }),
  ]);
  const giftOptions = giftVariants.map((v) => ({
    id: v.id,
    label: `${v.product.name}${v.name && v.name !== "Default" ? ` — ${v.name}` : ""}`,
    stock: v.inventory,
    price: v.price,
    image: parseImgs(v.images)[0] || coverImage(v.product.images),
  }));
  return (
    <AdminLayout>
      <DiscountsClient
        settings={{
          discountMode: settings?.discountMode === "ONE" ? "ONE" : "STACK",
          salesEnabled: settings?.salesEnabled !== false,
          promosEnabled: settings?.promosEnabled !== false,
          freeShippingMin: settings?.freeShippingMin ?? null,
        }}
        rules={rules}
        giftOptions={giftOptions}
        activePromos={activePromos}
        salesCount={salesCount}
      />
    </AdminLayout>
  );
}
