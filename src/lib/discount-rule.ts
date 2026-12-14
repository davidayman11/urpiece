export function parseRule(b: Record<string, unknown>) {
  const name = String(b.name || "").trim();
  const isGift = b.type === "GIFT";
  const type = isGift ? "GIFT" : ["FIXED", "SHIP_PERCENT", "SHIP_FIXED"].includes(String(b.type)) ? String(b.type) : "PERCENT";
  const isShip = type === "SHIP_PERCENT" || type === "SHIP_FIXED";
  const value = isGift ? 0 : Number(b.value);
  const minAmount = Math.max(0, Number(b.minAmount) || 0);
  const minItems = Math.max(0, Math.floor(Number(b.minItems) || 0));
  const giftVariantId = isGift ? String(b.giftVariantId || "").trim() : "";
  if (!name) return { error: "Give the discount a name" };
  if (isGift) {
    if (!giftVariantId) return { error: "Choose which product is given free" };
    if (minAmount <= 0 && minItems <= 0) return { error: "Set the order total (or number of products) needed to get the free gift" };
  } else {
    if (!Number.isFinite(value) || value <= 0) return { error: "Enter a discount value" };
    if (isShip && minAmount <= 0 && minItems <= 0) return { error: "Set the order total (or number of products) needed for the shipping discount" };
    if ((type === "PERCENT" || type === "SHIP_PERCENT") && value > 100) return { error: "Percent can't be more than 100" };
  }
  return {
    data: {
      name,
      nameAr: String(b.nameAr || "").trim() || null,
      type,
      value,
      minAmount,
      minItems,
      giftVariantId: giftVariantId || null,
      isActive: b.isActive !== false,
      startsAt: b.startsAt ? new Date(b.startsAt as string) : null,
      endsAt: b.endsAt ? new Date(b.endsAt as string) : null,
    },
  };
}
