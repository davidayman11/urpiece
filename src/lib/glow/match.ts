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

interface Candidate { choice: GlowChoice; products: string[]; total: number; /** made by hand in the admin */ ready: boolean; kinds: number }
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
    out.push({ choice: { v: parts.map((v) => v.id) }, products: set, total: sum(parts.map((v) => v.price)), ready: true, kinds: n });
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
      products: b.items.map((it) => it.productId), total: priced(parts), ready: true, kinds: n,
    });
  }
  return out;
}

/** every way to take n of these */
function* groups<T>(list: T[], n: number, from = 0): Generator<T[]> {
  if (n === 0) { yield []; return; }
  for (let i = from; i <= list.length - n; i++) for (const rest of groups(list, n - 1, i + 1)) yield [list[i], ...rest];
}
const shuffle = <T,>(list: T[], rand: () => number) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};

/** The products ticked in a pool, put together n at a time */
function putTogether(pool: GlowPool, n: PieceCount, color: GlowColor, stock: GlowStock, budget: number, rand: () => number): Candidate[] {
  const all = pool.products
    .map((id) => ({ p: stock.products.get(id)!, vs: usable(stock.products.get(id), color, stock.colors) }))
    .filter((x) => x.vs.length > 0 && x.vs[0].price <= budget)
    .sort((a, b) => a.vs[0].price - b.vs[0].price);
  // a big pool has thousands of combinations: the cheapest pieces (so a small budget always finds what there is) and some others
  const from = n === 1 || all.length <= 40 ? all : [...all.slice(0, 15), ...shuffle(all.slice(15), rand).slice(0, 25)];
  const out: Candidate[] = [];
  for (const g of groups(from, n)) {
    let parts = g.map((x) => x.vs[Math.floor(rand() * x.vs.length)]);
    if (sum(parts.map((v) => v.price)) > budget) parts = g.map((x) => x.vs[0]);
    const total = sum(parts.map((v) => v.price));
    if (total <= budget) out.push({ choice: { v: parts.map((v) => v.id) }, products: g.map((x) => x.p.id), total, ready: false, kinds: new Set(g.map((x) => x.p.category)).size });
  }
  return out;
}

export interface MatchInput { pool: GlowPool; pieces: PieceCount; color: GlowColor; budget: number; stock: GlowStock; /** matches this person already saw today (product ids of each) */ seen?: string[][]; /** how many matches */ want?: number; rand?: () => number }

/**
 * The matches of one spin (as many as the admin wants, if there are that many) from the pool, in stock, in the colour and within the budget. The ones made by hand and the ones
 * that make good use of the budget come up more often, with some luck in it, so every spin is different.
 */
export function matchChoices({ pool, pieces, color, budget, stock, seen = [], want = 3, rand = Math.random }: MatchInput): GlowChoice[] {
  const made = readyMade(pool, pieces, color, stock, budget, rand).filter((c) => c.total <= budget);
  const taken = new Set<string>();
  const all = [...made, ...putTogether(pool, pieces, color, stock, budget, rand)].filter((c) => { const k = keyOf(c.products); return !taken.has(k) && !!taken.add(k); });
  const old = new Set(seen.map(keyOf));
  const most = Math.max(1, ...all.map((c) => c.total));
  const left = all.map((c) => ({ c, score: rand() + 1.2 * (c.total / most) + (c.ready ? 0.5 : 0) + 0.4 * (c.kinds - 1) - (old.has(keyOf(c.products)) ? 20 : 0) }));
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
  const singles = pool.products.map((id) => usable(stock.products.get(id), color, stock.colors)).filter((v) => v.length > 0);
  const cheap = singles.map((v) => v[0].price).sort((a, b) => a - b);
  const dear = singles.map((v) => v[v.length - 1].price).sort((a, b) => b - a);
  let ways = cheap.length >= pieces ? 1 : 0;
  for (let i = 0; i < pieces && ways; i++) ways = (ways * (cheap.length - i)) / (i + 1);
  const lows = [...made.map((c) => c.total), ...(ways ? [sum(cheap.slice(0, pieces))] : [])];
  // a combination made by hand from ticked products is the same match
  const ticked = new Set(pool.products.filter((id) => usable(stock.products.get(id), color, stock.colors).length > 0));
  const extra = new Set(made.filter((c) => !c.products.every((id) => ticked.has(id))).map((c) => keyOf(c.products))).size;
  return { count: Math.round(ways) + extra, low: lows.length ? Math.min(...lows) : null, high: Math.max(0, ...made.map((c) => c.total), ways ? sum(dear.slice(0, pieces)) : 0) };
}
