import type { NamedItem } from "@/lib/localize";

/** How many products one free-gift offer can list */
export const MAX_GIFTS = 30;

/** A free gift the customer can have, as the cart and checkout show it. price = what it normally costs */
export interface GiftOption extends NamedItem { variantId: string; image: string; price: number }

/** What a free-gift offer gives this order. auto = there is nothing to choose (no more gifts than the customer may have) */
export interface GiftOffer { ruleId: string; name: string; limit: number; auto: boolean; options: GiftOption[] }

/** The products of a free-gift offer: variant ids, kept in DiscountRule.giftVariantId separated by commas */
export const giftIdsOf = (raw?: string | null): string[] => [...new Set((raw || "").split(",").map((x) => x.trim()).filter(Boolean))];

/** The gifts that go with the order: the ones the customer picked, never more than the offer allows (used by the shop and the server) */
export const givenGifts = (g: Pick<GiftOffer, "limit" | "auto" | "options">, picked: string[]): GiftOption[] =>
  g.auto ? g.options : [...new Set(picked)].flatMap((id) => g.options.filter((o) => o.variantId === id)).slice(0, g.limit);
