import { giftIdsOf, MAX_GIFTS } from "@/lib/gift-options";

export function parseRule(b: Record<string, unknown>) {
  const name = String(b.name || "").trim();
  const isGift = b.type === "GIFT";
  // the cheapest piece in the customer's cart is free ("buy 2, get 1 free")
  const isCheapest = b.type === "CHEAPEST";
  // a sale on every product: it changes the prices in the shop, so it has no number of products or order total
  const isStore = b.type === "STORE";
  const type = isGift ? "GIFT" : ["FIXED", "SHIP_PERCENT", "SHIP_FIXED", "CHEAPEST", "STORE"].includes(String(b.type)) ? String(b.type) : "PERCENT";
  const isShip = type === "SHIP_PERCENT" || type === "SHIP_FIXED";
  const value = isGift || isCheapest ? 0 : Number(b.value);
  const minAmount = isStore ? 0 : Math.max(0, Number(b.minAmount) || 0);
  const minItems = isStore ? 0 : Math.max(0, Math.floor(Number(b.minItems) || 0));
  const giftIds = isGift ? giftIdsOf(String(b.giftVariantId || "")) : [];
  const giftLimit = isGift ? Math.min(10, Math.max(1, Math.floor(Number(b.giftLimit) || 1))) : 1;
  if (!name) return { error: "Give the discount a name" };
  if (isGift) {
    if (giftIds.length === 0) return { error: "Choose the products customers can pick from" };
    if (giftIds.length > MAX_GIFTS) return { error: `Choose up to ${MAX_GIFTS} gifts` };
    if (minAmount <= 0 && minItems <= 0) return { error: "Set the order total (or number of products) needed to get the free gift" };
  } else if (isCheapest) {
    if (minItems < 2) return { error: "Set the number of products in the cart (2 or more). For \"buy 2, get 1 free\" write 3: the free one counts too." };
  } else {
    if (!Number.isFinite(value) || value <= 0) return { error: "Enter a discount value" };
    if (isShip && minAmount <= 0 && minItems <= 0) return { error: "Set the order total (or number of products) needed for the shipping discount" };
    if ((type === "PERCENT" || type === "SHIP_PERCENT" || isStore) && value > 100) return { error: "Percent can't be more than 100" };
  }
  return {
    data: {
      name,
      nameAr: String(b.nameAr || "").trim() || null,
      type,
      value,
      minAmount,
      minItems,
      giftVariantId: giftIds.join(",") || null,
      giftLimit,
      giftWithPromo: !isGift || b.giftWithPromo !== false,
      isActive: b.isActive !== false,
      startsAt: b.startsAt ? new Date(b.startsAt as string) : null,
      endsAt: b.endsAt ? new Date(b.endsAt as string) : null,
    },
  };
}
