export type SaleType = "PERCENT" | "FIXED";

/**
 * Price after a per-product sale. `value` is a percentage (0-100) when
 * type is PERCENT, or an amount in EGP taken off each unit when FIXED.
 * (Stored in the Product.salePercent column, which holds either.)
 */
export function salePrice(price: number, value: number | null | undefined, type: string | null | undefined = "PERCENT"): number {
  const v = Math.max(0, value || 0);
  if (!v) return price;
  if (type === "FIXED") return Math.max(0, Math.round((price - v) * 100) / 100);
  return Math.round(price * (100 - Math.min(100, v))) / 100;
}

/** Short badge text like "-20%" or "-50 EGP". Empty when there is no sale. */
export function saleLabel(value: number | null | undefined, type: string | null | undefined): string {
  const v = value || 0;
  if (v <= 0) return "";
  return type === "FIXED" ? `-${v} EGP` : `-${v}%`;
}

export interface SaleInfo {
  salePercent: number;
  saleType: string;
  saleStartsAt?: Date | string | null;
  saleEndsAt?: Date | string | null;
}

/** "ACTIVE" inside the window, "SCHEDULED" before it, "ENDED" after it, "NONE" without a sale. */
export function saleStatus(p: SaleInfo, now: Date = new Date()): "NONE" | "SCHEDULED" | "ACTIVE" | "ENDED" {
  if (!p.salePercent || p.salePercent <= 0) return "NONE";
  if (p.saleStartsAt && now < new Date(p.saleStartsAt)) return "SCHEDULED";
  if (p.saleEndsAt && now > new Date(p.saleEndsAt)) return "ENDED";
  return "ACTIVE";
}

/** Sale value that applies right now (0 when none/scheduled/ended). */
export function activeSaleValue(p: SaleInfo, now?: Date): number {
  return saleStatus(p, now) === "ACTIVE" ? p.salePercent : 0;
}

/** What is switched on for the whole store: do the products' own sales count, and the % off everything (0 = none) */
export interface StoreSales { own: boolean; percent: number }

/** "A sale on every product" (discounts of type STORE): the biggest one that is on right now, in % */
export function storePercent(rules: { type: string; isActive: boolean; value: number; startsAt: Date | null; endsAt: Date | null }[], now: Date = new Date()): number {
  const on = rules.filter((r) => r.type === "STORE" && r.isActive && (!r.startsAt || r.startsAt <= now) && (!r.endsAt || r.endsAt >= now));
  return Math.min(100, Math.max(0, ...on.map((r) => r.value)));
}

/** The sales that touch one product: its own (0 = none right now) and the one on the whole store */
export interface Sales { sale: number; saleType: string; storeSale: number }

export function salesOf(p: SaleInfo, store: StoreSales, now?: Date): Sales {
  return { sale: store.own ? activeSaleValue(p, now) : 0, saleType: p.saleType, storeSale: store.percent };
}

/** What one piece costs: the better of the two sales counts (never both), with the sale that gave that price */
export function bestSale(price: number, s: Sales): { price: number; value: number; type: string } {
  const own = salePrice(price, s.sale, s.saleType);
  const store = salePrice(price, s.storeSale);
  return store < own ? { price: store, value: s.storeSale, type: "PERCENT" } : { price: own, value: s.sale, type: s.saleType };
}
