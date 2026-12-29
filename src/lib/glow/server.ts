import { cache } from "react";
import { prisma } from "@/lib/prisma";
import { parseJson } from "@/lib/utils";
import { bestSale, salesOf, storePercent, type StoreSales } from "@/lib/pricing";
import { allocateBundle, bundlePrice } from "@/lib/bundles";
import { coverImage, parseImgs } from "@/lib/product-images";
import { nextShopDay, shopDay } from "./day";
import { autoMetal, matchChoices, metalIn, poolFacts, type GlowBundle, type GlowChoice, type GlowProduct, type GlowStock, isKindOf, kindsOf, onlyType } from "./match";
import { GLOW_DAYS, GLOW_KEY, GLOW_KINDS, PIECE_COUNTS, glowUnit, normalizeGlow, type GlowColor, type GlowKind, type GlowPurpose, type GlowSettings, type GlowType, type PieceCount } from "./settings";
import type { GlowSpin, Prisma } from "@prisma/client";

export interface GlowFilters { budget: number; purpose: GlowPurpose; pieces: PieceCount; color: GlowColor; /** only asked for one piece */ type: GlowType }
/** percent = the "For Myself" discount on the day of the spin (0 for a gift), want = how many matches a spin gave that day */
export type SavedFilters = GlowFilters & { percent: number; want: number };

export interface GlowPieceView { variantId: string; name: string; nameAr?: string; option: string; optionAr?: string; image: string; href: string }
export interface GlowChoiceView {
  /** its place in the spin, which is what the cart remembers */
  i: number;
  bundle?: { name: string; nameAr?: string };
  pieces: GlowPieceView[];
  /** normal price, today's price in the shop, and what this customer pays */
  list: number; total: number; pay: number;
  soldOut: boolean; saved: boolean;
}
export interface GlowSpinView extends SavedFilters { id: string; number: number; today: boolean; choices: GlowChoiceView[] }
export interface GlowState { used: number; limit: number; /** when new spins unlock, and the server's clock now */ resetAt: number; now: number; spins: GlowSpinView[] }

/** The saved settings (read once for a page, however many parts of it need them) */
export const loadGlow = cache(async (): Promise<GlowSettings> => {
  const row = await prisma.siteSetting.findUnique({ where: { key: GLOW_KEY } });
  return normalizeGlow(parseJson<unknown>(row?.value || "{}", {}));
});

/** offers = does the sale on the whole store count for matches? */
async function storeSales(offers: boolean): Promise<StoreSales> {
  const [settings, rules] = await Promise.all([
    prisma.paymentSettings.findFirst({ select: { salesEnabled: true } }),
    prisma.discountRule.findMany({ where: { isActive: true, type: "STORE" } }),
  ]);
  return { own: settings?.salesEnabled !== false, percent: offers ? storePercent(rules) : 0 };
}

/** every category a product is in */
const groupsOf = (p: { categoryId: string | null; categoryIds: string }) => [...new Set([p.categoryId, ...parseJson<string[]>(p.categoryIds, [])].filter((x): x is string => !!x))];
const allCategories = () => prisma.category.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true, nameAr: true } });

type ProductRow = Prisma.ProductGetPayload<{ include: { variants: true } }>;
const toGlowProduct = (p: ProductRow, store: StoreSales): GlowProduct => ({
  id: p.id, category: p.categoryId, groups: groupsOf(p), auto: autoMetal(p),
  variants: p.variants.map((v) => ({ id: v.id, price: bestSale(v.price, salesOf(p, store)).price, list: v.price, stock: v.inventory, own: metalIn(v.name, v.nameAr) })),
});

/** The products and bundles of these pools, with today's prices and stock */
export async function loadStock(s: GlowSettings, counts: PieceCount[] = PIECE_COUNTS): Promise<GlowStock> {
  const pools = counts.map((n) => s.pools[n]);
  const bundles = await prisma.bundle.findMany({
    where: { id: { in: pools.flatMap((p) => p.bundles) }, isActive: true, mode: "FIXED" },
    select: { id: true, priceType: true, priceValue: true, items: { orderBy: { sortOrder: "asc" }, select: { id: true, productId: true, variantId: true } } },
  });
  const wanted = [...new Set([...pools.flatMap((p) => [...p.products, ...p.sets.flat()]), ...bundles.flatMap((b) => b.items.map((i) => i.productId))])];
  const [products, store, categories] = await Promise.all([
    prisma.product.findMany({ where: { id: { in: wanted }, isActive: true }, include: { variants: { where: { isActive: true } } } }),
    storeSales(s.offers),
    allCategories(),
  ]);
  return {
    colors: s.colors,
    kinds: kindsOf(categories, s.kinds),
    bundles: new Map(bundles.map((b) => [b.id, b])),
    products: new Map(products.map((p) => [p.id, toGlowProduct(p, store)])),
  };
}

/** plain = the prices without the sale on the whole store, for when it doesn't count for matches */
export type AdminGlowProduct = GlowProduct & { plain: Record<string, number>; name: string; image: string; group: string };
export type AdminGlowBundle = GlowBundle & { name: string; image: string };

/** The types there are in the pool for one piece. With fewer than two there is nothing to ask. */
export async function glowTypes(s: GlowSettings): Promise<GlowKind[]> {
  const pool = s.pools[1];
  const [categories, inBundles] = await Promise.all([
    allCategories(),
    pool.bundles.length ? prisma.bundleItem.findMany({ where: { bundleId: { in: pool.bundles }, bundle: { isActive: true } }, select: { productId: true } }) : [],
  ]);
  const products = await prisma.product.findMany({ where: { id: { in: [...pool.products, ...inBundles.map((i) => i.productId)] }, isActive: true }, select: { categoryId: true, categoryIds: true } });
  const kinds = kindsOf(categories, s.kinds);
  const there = GLOW_KINDS.filter((k) => products.some((p) => isKindOf(groupsOf(p), k, kinds)));
  return there.length > 1 ? there : [];
}

/** Everything the admin page can put in a pool */
export async function glowCatalog(): Promise<{ products: AdminGlowProduct[]; bundles: AdminGlowBundle[]; categories: { id: string; name: string; nameAr: string | null }[] }> {
  const [products, bundles, store, categories] = await Promise.all([
    prisma.product.findMany({ where: { isActive: true }, orderBy: { name: "asc" }, include: { variants: { where: { isActive: true } }, category: { select: { name: true } } } }),
    prisma.bundle.findMany({
      where: { isActive: true, mode: "FIXED" }, orderBy: { name: "asc" },
      select: { id: true, name: true, image: true, priceType: true, priceValue: true, items: { orderBy: { sortOrder: "asc" }, select: { id: true, productId: true, variantId: true, product: { select: { images: true, variants: { select: { images: true } } } } } } },
    }),
    storeSales(true),
    allCategories(),
  ]);
  const plainOf = (p: ProductRow) => Object.fromEntries(toGlowProduct(p, { ...store, percent: 0 }).variants.map((v) => [v.id, v.price]));
  return {
    categories,
    products: products.map((p) => ({ ...toGlowProduct(p, store), plain: plainOf(p), name: p.name.trim(), image: coverImage(p.images, p.variants), group: p.category?.name ?? "" })),
    bundles: bundles.map(({ items, image, ...b }) => ({
      ...b, image: image || (items[0] ? coverImage(items[0].product.images, items[0].product.variants) : ""),
      items: items.map(({ id, productId, variantId }) => ({ id, productId, variantId })),
    })),
  };
}

/** The two ends of the budget slider: the cheapest match there is, and a budget that reaches the dearest one */
export async function glowRange(s: GlowSettings): Promise<GlowSettings["range"]> {
  const stock = await loadStock(s);
  const facts = PIECE_COUNTS.map((n) => poolFacts(s.pools[n], n, "all", stock));
  const lows = facts.flatMap((f) => (f.low === null ? [] : [f.low]));
  if (!lows.length) return s.range;
  const low = Math.max(50, Math.ceil(Math.min(...lows) / 50) * 50);
  return { low, high: Math.max(low + 500, Math.ceil(Math.max(...facts.map((f) => f.high)) / 100) * 100) };
}

/** the first spins were saved without a type and always had three matches */
export const filtersOf = (r: Pick<GlowSpin, "filters">): SavedFilters => ({ budget: 0, purpose: "self", pieces: 1, color: "all", type: "all", percent: 0, want: 3, ...parseJson<Partial<SavedFilters>>(r.filters, {}) });
export const choicesOf = (r: Pick<GlowSpin, "results">) => parseJson<GlowChoice[]>(r.results, []);
const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000);
/** The discount a match has in the cart. After some days it goes back to the normal price. */
export const percentOf = (r: Pick<GlowSpin, "filters" | "createdAt">) => { const f = filtersOf(r); return f.purpose === "self" && r.createdAt > daysAgo(GLOW_DAYS) ? Math.min(90, Math.max(0, Number(f.percent) || 0)) : 0; };

/** Saved spins with the names, photos and prices of today */
async function show(rows: GlowSpin[], s: GlowSettings): Promise<GlowSpinView[]> {
  const day = shopDay();
  const all = rows.flatMap(choicesOf);
  const [variants, bundles, store] = await Promise.all([
    prisma.variant.findMany({ where: { id: { in: [...new Set(all.flatMap((c) => c.v))] } }, include: { product: { include: { variants: { select: { images: true, isActive: true } } } } } }),
    prisma.bundle.findMany({ where: { id: { in: all.flatMap((c) => (c.b ? [c.b] : [])) }, isActive: true }, select: { id: true, name: true, nameAr: true, priceType: true, priceValue: true } }),
    storeSales(s.offers),
  ]);
  const byId = new Map(variants.map((v) => [v.id, v]));
  return rows.map((r) => {
    const f = filtersOf(r);
    const percent = percentOf(r);
    const saved = parseJson<number[]>(r.saved, []);
    return {
      ...f, percent, id: r.id, number: r.number, today: r.day === day,
      choices: choicesOf(r).flatMap((c, i): GlowChoiceView[] => {
        const vs = c.v.flatMap((id) => byId.get(id) ?? []);
        const b = c.b ? bundles.find((x) => x.id === c.b) : undefined;
        if (vs.length !== c.v.length || (c.b && !b)) return []; // a product or bundle that was deleted
        const list = vs.reduce((sum, v) => sum + v.price, 0);
        // the same sums as the order (pricing-engine.ts), piece by piece
        const units = b ? allocateBundle(vs.map((v) => v.price), bundlePrice(b.priceType, b.priceValue, list)) : vs.map((v) => bestSale(v.price, salesOf(v.product, store)).price);
        const add = (xs: number[]) => Math.round(xs.reduce((x, y) => x + y, 0) * 100) / 100;
        return [{
          i, bundle: b ? { name: b.name, nameAr: b.nameAr ?? undefined } : undefined,
          pieces: vs.map((v) => ({
            variantId: v.id, name: v.product.name.trim(), nameAr: v.product.nameAr ?? undefined,
            option: v.product.variants.filter((x) => x.isActive).length > 1 ? v.name.trim() : "", optionAr: v.nameAr ?? undefined,
            image: parseImgs(v.images)[0] || coverImage(v.product.images, v.product.variants), href: `/product/${v.product.slug}`,
          })),
          list: add([list]), total: add(units), pay: add(units.map((u) => glowUnit(u, percent))),
          soldOut: vs.some((v) => !v.isActive || !v.product.isActive || v.inventory < c.v.filter((id) => id === v.id).length), saved: saved.includes(i),
        }];
      }),
    };
  });
}

/** Today's spins of this email, and the older ones with a heart on a match */
export async function glowState(email: string, s: GlowSettings): Promise<GlowState> {
  const now = Date.now();
  const day = shopDay(now);
  const rows = await prisma.glowSpin.findMany({ where: { email, createdAt: { gte: daysAgo(GLOW_DAYS) } }, orderBy: { createdAt: "asc" } });
  const today = rows.filter((r) => r.day === day);
  return { used: Math.min(today.length, s.limit), limit: s.limit, resetAt: nextShopDay(now), now, spins: await show(rows.filter((r) => r.day === day || parseJson<number[]>(r.saved, []).length > 0), s) };
}

/** Someone who used the spin: how often, and when (ms) */
export interface GlowPerson { email: string; spins: number; first: number; last: number }

/** Every email that made at least one spin, the newest first */
export async function glowEmails(): Promise<GlowPerson[]> {
  const rows = await prisma.glowSpin.groupBy({ by: ["email"], _count: { _all: true }, _min: { createdAt: true }, _max: { createdAt: true } });
  return rows.map((r) => ({ email: r.email, spins: r._count._all, first: +(r._min.createdAt ?? 0), last: +(r._max.createdAt ?? 0) })).sort((a, b) => b.last - a.last);
}

export type SpinResult = { ok: true; state: GlowState; id: string } | { ok: false; why: "limit"; state: GlowState } | { ok: false; why: "none"; /** the lowest price for this number of pieces in this colour (null = nothing in stock) */ low: number | null };

/** One spin. It only counts when there is something to show. */
export async function spin(email: string, f: GlowFilters, s: GlowSettings): Promise<SpinResult> {
  const stock = await loadStock(s, [f.pieces]);
  const pool = f.pieces === 1 ? onlyType(s.pools[1], f.type, stock) : s.pools[f.pieces];
  const products = new Map([...stock.products.values()].flatMap((p) => p.variants.map((v) => [v.id, p.id] as const)));
  // two taps (or two phones) at the same moment: the database lets only one of them have a number, the other tries the next
  for (let turn = 0; turn < 4; turn++) {
    const day = shopDay();
    const today = await prisma.glowSpin.findMany({ where: { email, day }, select: { number: true, results: true } });
    if (today.length >= s.limit) break;
    const seen = today.flatMap(choicesOf).map((c) => c.v.map((id) => products.get(id) ?? id));
    const choices = matchChoices({ pool, pieces: f.pieces, color: f.color, budget: f.budget, stock, seen, want: s.choices });
    if (choices.length === 0) return { ok: false, why: "none", low: poolFacts(pool, f.pieces, f.color, stock).low };
    try {
      const filters: SavedFilters = { ...f, percent: f.purpose === "self" ? s.percent : 0, want: s.choices };
      const row = await prisma.glowSpin.create({ data: { email, day, number: Math.max(0, ...today.map((r) => r.number)) + 1, filters: JSON.stringify(filters), results: JSON.stringify(choices) } });
      return { ok: true, state: await glowState(email, s), id: row.id };
    } catch (e) {
      if ((e as { code?: string })?.code !== "P2002") throw e;
    }
  }
  return { ok: false, why: "limit", state: await glowState(email, s) };
}
