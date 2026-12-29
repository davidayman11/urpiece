import { bundlePrice } from "@/lib/bundles";
import type { GlowColor, GlowKind, GlowPool, GlowType, Metal, PieceCount } from "./settings";

/** The matchmaking itself: no database in here, so the admin page can show what each pool gives before it is saved. */

export interface GlowVariant { id: string; /** what the shop asks for it now */ price: number; /** its normal price (bundles are worked out from it) */ list: number; stock: number; /** the colour its own name says */ own: Metal | null }
export interface GlowProduct { id: string; category: string | null; /** all its categories */ groups: string[]; /** the colour its name or description says */ auto: Metal | null; variants: GlowVariant[] }
export interface GlowBundle { id: string; priceType: string; priceValue: number; items: { id: string; productId: string; variantId: string | null }[] }
export interface GlowStock { products: Map<string, GlowProduct>; bundles: Map<string, GlowBundle>; colors: Record<string, Metal>; /** what the pieces of each category are */ kinds: Record<string, GlowKind> }

/** One match as it is saved: the variants, and the bundle they are sold as (if it is one) */
export interface GlowChoice { v: string[]; b?: string; s?: Record<string, string> }

const GOLD = /gold|ذهب/i, SILVER = /silver|فض[يةه]/i;
/** The colour a text talks about. Both = a mixed finish, which only comes up under "All". */
export function metalIn(...texts: (string | null | undefined)[]): Metal | null {
  const s = texts.filter(Boolean).join(" ");
  const g = GOLD.test(s), v = SILVER.test(s);
  return g && v ? "mixed" : g ? "gold" : v ? "silver" : null;
}
/** The colour a product's name says; its description only counts when it names one colour ("18K gold-plated") */
export function autoMetal(p: { name: string; nameAr?: string | null; description?: string | null }): Metal | null {
  const d = metalIn(p.description);
  return metalIn(p.name, p.nameAr) ?? (d === "mixed" ? null : d);
}
export const metalOf = (p: Pick<GlowProduct, "id" | "auto">, v: Pick<GlowVariant, "own">, colors: Record<string, Metal>): Metal | null => v.own ?? colors[p.id] ?? p.auto;

/** What a category holds, from its name ("Earrings" are not rings) */
export function kindIn(...names: (string | null | undefined)[]): GlowKind {
  const s = names.filter(Boolean).join(" ");
  if (/neck|pendant|choker|قلاد|قلائد|سلسل|سلاسل|عقد|عقود/i.test(s)) return "necklace";
  if (/brace|bangle|cuff|hand\s?chain|سوار|[أا]ساور|[أا]نسيال|غوايش/i.test(s)) return "bracelet";
  if (!/ear[\s-]?ring/i.test(s) && /\brings?\b|خاتم|خواتم/i.test(s)) return "ring";
  return "other";
}
export const kindsOf = (categories: { id: string; name: string; nameAr?: string | null }[], own: Record<string, GlowKind>): Record<string, GlowKind> =>
  Object.fromEntries(categories.map((c) => [c.id, own[c.id] ?? kindIn(c.name, c.nameAr)]));
/** A necklace that is also in "Matching For Couples" is a necklace; "other" is what is in no category of the three */
export function isKindOf(groups: string[], kind: GlowKind, kinds: Record<string, GlowKind>): boolean {
  const known = groups.map((g) => kinds[g]).filter((k) => k && k !== "other");
  return kind === "other" ? known.length === 0 : known.includes(kind);
}
/** The part of a pool that is of this type */
export function onlyType(pool: GlowPool, type: GlowType, stock: GlowStock): GlowPool {
  if (type === "all") return pool;
  const fits = (id: string) => { const p = stock.products.get(id); return !!p && isKindOf(p.groups, type, stock.kinds); };
  return { products: pool.products.filter(fits), sets: pool.sets.filter((s) => s.every(fits)), bundles: pool.bundles.filter((id) => stock.bundles.get(id)?.items.every((it) => fits(it.productId))) };
}

/** The options of a product that are in stock in this colour, the cheapest first */
function usable(p: GlowProduct | undefined, color: GlowColor, colors: Record<string, Metal>, by: "price" | "list" = "price"): GlowVariant[] {
  if (!p) return [];
  return p.variants.filter((v) => v.stock > 0 && (color === "all" || metalOf(p, v, colors) === color)).sort((a, b) => a[by] - b[by]);
}

interface Candidate { choice: GlowChoice; products: string[]; total: number }
const keyOf = (products: string[]) => [...products].sort().join();
const sum = (xs: number[]) => Math.round(xs.reduce((a, b) => a + b, 0) * 100) / 100;

/** The combinations and bundles of a pool, each with an option in this colour for every piece. null = it can't be sold */
function readyMade(pool: GlowPool, n: PieceCount, color: GlowColor, stock: GlowStock, budget: number, rand: () => number): Candidate[] {
  const out: Candidate[] = [];
  for (const set of pool.sets) {
    const lists = set.map((id) => usable(stock.products.get(id), color, stock.colors));
    if (set.length !== n || lists.some((l) => !l.length)) continue;
    let parts = lists.map((l) => l[Math.floor(rand() * l.length)]);
    if (sum(parts.map((v) => v.price)) > budget) parts = lists.map((l) => l[0]);
    out.push({ choice: { v: parts.map((v) => v.id) }, products: set, total: sum(parts.map((v) => v.price)) });
  }
  for (const id of pool.bundles) {
    const b = stock.bundles.get(id);
    if (!b || b.items.length !== n) continue;
    const lists = b.items.map((it) => usable(stock.products.get(it.productId), color, stock.colors, "list").filter((v) => !it.variantId || v.id === it.variantId));
    if (lists.some((l) => !l.length)) continue;
    const priced = (parts: GlowVariant[]) => bundlePrice(b.priceType, b.priceValue, sum(parts.map((v) => v.list)));
    let parts = lists.map((l) => l[Math.floor(rand() * l.length)]);
    if (priced(parts) > budget) parts = lists.map((l) => l[0]);
    out.push({
      choice: { v: parts.map((v) => v.id), b: b.id, s: Object.fromEntries(b.items.map((it, i) => [it.id, parts[i].id])) },
      products: b.items.map((it) => it.productId), total: priced(parts),
    });
  }
  return out;
}

/** The products ticked in a pool. Each one is a match of its own: a set of 2 or 3 pieces is already one product */
function singles(pool: GlowPool, color: GlowColor, stock: GlowStock, budget: number, rand: () => number): Candidate[] {
  return pool.products.flatMap((id) => {
    const fits = usable(stock.products.get(id), color, stock.colors).filter((v) => v.price <= budget);
    if (!fits.length) return [];
    const v = fits[Math.floor(rand() * fits.length)];
    return [{ choice: { v: [v.id] }, products: [id], total: v.price }];
  });
}

export interface MatchInput { pool: GlowPool; pieces: PieceCount; color: GlowColor; budget: number; stock: GlowStock; /** matches this person already saw today (product ids of each) */ seen?: string[][]; /** how many matches */ want?: number; rand?: () => number }

/**
 * The matches of one spin (as many as the admin wants, if there are that many) from the pool, in stock, in the colour and within the budget.
 * Everything selected in the pool is one match: a product, a bundle or a combination. The ones that make good use of the budget come up
 * more often, with some luck in it, so every spin is different.
 */
export function matchChoices({ pool, pieces, color, budget, stock, seen = [], want = 3, rand = Math.random }: MatchInput): GlowChoice[] {
  const made = readyMade(pool, pieces, color, stock, budget, rand).filter((c) => c.total <= budget);
  const taken = new Set<string>();
  const all = [...made, ...singles(pool, color, stock, budget, rand)].filter((c) => { const k = keyOf(c.products); return !taken.has(k) && !!taken.add(k); });
  const old = new Set(seen.map(keyOf));
  const most = Math.max(1, ...all.map((c) => c.total));
  const left = all.map((c) => ({ c, score: rand() + 1.2 * (c.total / most) - (old.has(keyOf(c.products)) ? 20 : 0) }));
  const out: GlowChoice[] = [];
  while (out.length < want && left.length > 0) {
    let best = 0;
    for (let i = 1; i < left.length; i++) if (left[i].score > left[best].score) best = i;
    const [{ c }] = left.splice(best, 1);
    out.push(c.choice);
    // different ideas: a piece that is already in one of them counts against the next
    for (const x of left) x.score -= 2.5 * x.c.products.filter((id) => c.products.includes(id)).length;
  }
  return out;
}

/** What a pool can give in a colour: how many different matches, and the lowest price (null = none) */
export function poolFacts(pool: GlowPool, pieces: PieceCount, color: GlowColor, stock: GlowStock): { count: number; low: number | null; high: number } {
  const made = readyMade(pool, pieces, color, stock, 0, () => 0); // budget 0 = always the cheapest options
  const own = pool.products.flatMap((id) => { const vs = usable(stock.products.get(id), color, stock.colors); return vs.length ? [{ id, low: vs[0].price, high: vs[vs.length - 1].price }] : []; });
  const lows = [...made.map((c) => c.total), ...own.map((x) => x.low)];
  return {
    // a bundle and a combination of the same products are the same match
    count: new Set([...made.map((c) => keyOf(c.products)), ...own.map((x) => x.id)]).size,
    low: lows.length ? Math.min(...lows) : null,
    high: Math.max(0, ...made.map((c) => c.total), ...own.map((x) => x.high)),
  };
}
