import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { giftIdsOf } from "@/lib/gift-options";
import { loadGlow } from "@/lib/glow/server";

export const dynamic = "force-dynamic";

/** Public: the automatic order rules that are on right now (discounts, free gift, shipping discount) for the cart messages. */
export async function GET() {
  const now = new Date();
  const [rules, glow] = await Promise.all([prisma.discountRule.findMany({
    where: { isActive: true, type: { not: "STORE" }, AND: [{ OR: [{ startsAt: null }, { startsAt: { lte: now } }] }, { OR: [{ endsAt: null }, { endsAt: { gte: now } }] }] },
    orderBy: [{ minItems: "asc" }, { minAmount: "asc" }],
    select: { id: true, name: true, nameAr: true, giftLimit: true, minItems: true, minAmount: true, type: true, value: true, giftVariantId: true },
  }), loadGlow()]);
  const giftIds = rules.flatMap((r) => (r.type === "GIFT" ? giftIdsOf(r.giftVariantId) : []));
  const gifts = giftIds.length
    ? await prisma.variant.findMany({ where: { id: { in: giftIds }, isActive: true, inventory: { gt: 0 } }, select: { id: true, product: { select: { name: true, nameAr: true } } } })
    : [];
  return NextResponse.json({
    /** do Spin Your Glow matches count for these? */
    matches: glow.offers,
    rules: rules.flatMap((r) => {
      const base = { id: r.id, minItems: r.minItems, minAmount: r.minAmount, type: r.type, value: r.value };
      if (r.type !== "GIFT") return [base];
      const ids = giftIdsOf(r.giftVariantId);
      const inStock = gifts.filter((g) => ids.includes(g.id));
      // nothing left to give: don't promise it
      return inStock.length === 0 ? [] : [{ ...base, name: r.name, nameAr: r.nameAr, giftLimit: r.giftLimit, giftCount: inStock.length, giftName: inStock[0].product.name, giftNameAr: inStock[0].product.nameAr }];
    }),
  });
}
