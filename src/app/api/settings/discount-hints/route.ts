import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

/** Public: the automatic order rules that are on right now (discounts, free gift, shipping discount) for the cart messages. */
export async function GET() {
  const now = new Date();
  const rules = await prisma.discountRule.findMany({
    where: { isActive: true, type: { not: "STORE" }, AND: [{ OR: [{ startsAt: null }, { startsAt: { lte: now } }] }, { OR: [{ endsAt: null }, { endsAt: { gte: now } }] }] },
    orderBy: [{ minItems: "asc" }, { minAmount: "asc" }],
    select: { minItems: true, minAmount: true, type: true, value: true, giftVariantId: true },
  });
  const giftIds = rules.map((r) => r.giftVariantId).filter(Boolean) as string[];
  const gifts = giftIds.length
    ? await prisma.variant.findMany({ where: { id: { in: giftIds } }, select: { id: true, product: { select: { name: true, nameAr: true } } } })
    : [];
  return NextResponse.json({
    rules: rules.map((r) => {
      const g = gifts.find((x) => x.id === r.giftVariantId);
      return { minItems: r.minItems, minAmount: r.minAmount, type: r.type, value: r.value, giftName: g?.product.name || null, giftNameAr: g?.product.nameAr || null };
    }),
  });
}
