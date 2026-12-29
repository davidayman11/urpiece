import { salePrice } from "@/lib/pricing";

/** Pure bundle maths, shared by the server (real prices) and the browser (live preview). */

export type BundlePriceType = "FIXED" | "PERCENT";

const round = (n: number) => Math.round(n * 100) / 100;

/**
 * Bundle price for a given sum of regular prices. Never more than the regular total.
 * A % off is rounded down like every other discount; a price typed by the admin stays exactly as typed.
 */
export function bundlePrice(type: string, value: number, listTotal: number): number {
  return type === "PERCENT" ? salePrice(listTotal, value) : round(Math.max(0, Math.min(listTotal, value)));
}

/** A bundle with these options, as the cart and the price check call it */
export const bundleKey = (bundleId: string, selections?: Record<string, string> | null) =>
  `${bundleId}|${Object.entries(selections ?? {}).sort().map(([k, v]) => `${k}:${v}`).join(",")}`;

/**
 * Split a price across its items in proportion to their regular prices, so that the parts add up exactly.
 * The parts are multiples of 5 EGP too when the price is one (whole pounds if that would leave an item with nothing).
 */
export function allocateBundle(listPrices: number[], bundleTotal: number): number[] {
  const sum = listPrices.reduce((a, b) => a + b, 0);
  for (const step of [5, 1, 0.01]) {
    const units = bundleTotal / step;
    if (Math.abs(units - Math.round(units)) > 1e-6) continue;
    const shares = listPrices.map((p) => (sum > 0 ? (p / sum) * units : units / listPrices.length));
    const parts = shares.map((s) => Math.floor(s + 1e-9));
    const left = Math.round(units) - parts.reduce((a, b) => a + b, 0);
    // what is left goes to the parts that lost the most by rounding down
    shares.map((s, i) => ({ i, lost: s - parts[i] })).sort((a, b) => b.lost - a.lost).slice(0, left).forEach(({ i }) => parts[i]++);
    if (step === 0.01 || parts.every((p, i) => p > 0 || listPrices[i] <= 0)) return parts.map((p) => round(p * step));
  }
  return listPrices.map(() => 0); // (not reached: every price fits one of the steps)
}

export interface BundleViewItem {
  id: string;
  productId: string;
  variantId: string | null;
  product: { name: string; nameAr?: string | null; images: string; slug: string; isActive: boolean; variants: { id: string; name: string; nameAr?: string | null; price: number; inventory: number; isActive: boolean; images?: string }[] };
}
export interface BundleView {
  id: string; name: string; nameAr?: string | null; descriptionAr?: string | null; slug: string; description: string | null; image: string | null;
  priceType: string; priceValue: number; items: BundleViewItem[];
  mode?: string; pickMin?: number; pickMax?: number;
}

/** Card-level numbers: cheapest regular total, bundle price, and whether it can be bought right now. */
export function summarizeBundle(b: BundleView) {
  if (b.mode === "PICK") {
    // build-your-own: one fixed price; buyable while enough listed products are in stock
    const ok = b.items.filter((it) => {
      const vs = it.product.variants.filter((v) => v.isActive && v.inventory > 0 && (!it.variantId || v.id === it.variantId));
      return it.product.isActive && vs.length > 0;
    }).length;
    return { listTotal: 0, price: round(b.priceValue), savings: 0, hasChoice: true, inStock: ok >= Math.max(1, b.pickMin ?? 1) };
  }
  let listTotal = 0;
  let hasChoice = false;
  let inStock = true;
  for (const it of b.items) {
    const vs = it.product.variants.filter((v) => v.isActive);
    const pool = it.variantId ? vs.filter((v) => v.id === it.variantId) : vs;
    if (!it.variantId) hasChoice = true;
    const available = pool.filter((v) => v.inventory > 0);
    if (!it.product.isActive || available.length === 0) { inStock = false; }
    const prices = (available.length ? available : pool).map((v) => v.price);
    listTotal += prices.length ? Math.min(...prices) : 0;
  }
  const price = bundlePrice(b.priceType, b.priceValue, listTotal);
  return { listTotal: round(listTotal), price, savings: round(listTotal - price), hasChoice, inStock };
}
