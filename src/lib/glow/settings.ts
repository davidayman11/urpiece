import { allocateBundle } from "@/lib/bundles";
import { salePrice } from "@/lib/pricing";

/** "Spin Your Glow": what the admin decides (Admin > Spin Your Glow). Kept as JSON in SiteSetting "glow". */

export type Metal = "gold" | "silver" | "mixed";
export type GlowColor = "gold" | "silver" | "all";
export type GlowPurpose = "gift" | "self";
export type PieceCount = 1 | 2 | 3;
export const PIECE_COUNTS: PieceCount[] = [1, 2, 3];
/** What a single piece can be. "all" is the customer's answer when it doesn't matter */
export type GlowKind = "necklace" | "bracelet" | "ring" | "other";
export type GlowType = GlowKind | "all";
export const GLOW_KINDS: GlowKind[] = ["necklace", "bracelet", "ring", "other"];
/** how many matches one spin can show at most */
export const MAX_CHOICES = 6;

/** What can come up when a customer asks for this many pieces. Nothing outside it is ever shown, and each thing in it is one match. */
export interface GlowPool {
  /** products (for 2 or 3 pieces: sets that are sold as one product) */
  products: string[];
  /** combinations made in the admin: lists of product ids that come up together */
  sets: string[][];
  /** ready-made bundles with exactly this many pieces */
  bundles: string[];
}

export interface GlowSettings {
  on: boolean;
  title: string; titleAr: string;
  subtitle: string; subtitleAr: string;
  /** do the discounts of Admin > Discounts (whole-store sale, order discounts, free gifts, buy 2 get 1, shipping) count for
      matches? Off = a match gets none of them and doesn't count toward them. The products' own sale prices always count */
  offers: boolean;
  /** matches in one spin */
  choices: number;
  /** spins a day for one email */
  limit: number;
  /** % off for "For Myself" */
  percent: number;
  celebrate: string; celebrateAr: string;
  pack: { image: string; title: string; titleAr: string; text: string; textAr: string; /** the name + gift card preview */ note: boolean };
  pools: Record<PieceCount, GlowPool>;
  /** the colour of products whose name and options don't say it (product id -> colour) */
  colors: Record<string, Metal>;
  /** what the pieces of a category are, where its name doesn't say it (category id -> kind) */
  kinds: Record<string, GlowKind>;
  /** worked out when the settings are saved: the ends of the budget slider */
  range: { low: number; high: number };
}

export const GLOW_KEY = "glow";
/** a match keeps its discount in the cart for this long */
export const GLOW_DAYS = 7;

const emptyPool = (): GlowPool => ({ products: [], sets: [], bundles: [] });

export const GLOW_DEFAULTS: GlowSettings = {
  on: false,
  title: "Spin Your Glow ✨", titleAr: "لفّي واكتشفي لمعتكِ ✨",
  subtitle: "Set your vibe & budget, get {n} curated matches.", subtitleAr: "حددي ذوقكِ وميزانيتكِ، ونختار لكِ {n} اقتراحات منسّقة.",
  offers: false,
  choices: 3,
  limit: 3,
  percent: 5,
  celebrate: "Congratulations! You found your best match ✨", celebrateAr: "مبروك! لقيتي القطعة الأنسب ليكي ✨",
  pack: {
    image: "", title: "Free Premium Gift Packaging", titleAr: "تغليف هدايا فاخر مجاناً",
    text: "Wrapped and ready to give, with our compliments.", textAr: "مغلّفة وجاهزة للإهداء، هدية منّا.",
    note: true,
  },
  pools: { 1: emptyPool(), 2: emptyPool(), 3: emptyPool() },
  colors: {},
  kinds: {},
  range: { low: 100, high: 3000 },
};

/** the subtitles from before the number of matches could be changed: they follow the number now */
const FIXED_3 = ["Set your vibe & budget, get 3 curated matches.", "حددي ذوقكِ وميزانيتكِ، ونختار لكِ 3 اقتراحات منسّقة."];
const isKind = (x: unknown): x is GlowKind => GLOW_KINDS.includes(x as GlowKind);
const isMetal = (x: unknown): x is Metal => x === "gold" || x === "silver" || x === "mixed";
const ids = (x: unknown): string[] => (Array.isArray(x) ? [...new Set(x.filter((i): i is string => typeof i === "string" && !!i))] : []);
const whole = (x: unknown, min: number, max: number, def: number) => {
  const n = Math.round(Number(x));
  return x === "" || x === null || x === undefined || !Number.isFinite(n) ? def : Math.min(max, Math.max(min, n));
};

/** Whatever was saved or sent, made safe. A missing text gets its default; an Arabic text may be left empty (English is shown). */
export function normalizeGlow(raw: unknown): GlowSettings {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const d = GLOW_DEFAULTS;
  const text = (o: Record<string, unknown>, k: string, def: string, max = 300) => {
    const v = o[k];
    if (typeof v !== "string" || FIXED_3.includes(v.trim())) return def;
    return v.trim().slice(0, max) || (k.endsWith("Ar") ? "" : def);
  };
  const pack = (r.pack && typeof r.pack === "object" ? r.pack : {}) as Record<string, unknown>;
  const image = typeof pack.image === "string" ? pack.image.trim().slice(0, 1000) : "";
  const pools = (r.pools && typeof r.pools === "object" ? r.pools : {}) as Record<string, Record<string, unknown> | undefined>;
  const range = (r.range && typeof r.range === "object" ? r.range : {}) as Record<string, unknown>;
  const pool = (n: PieceCount): GlowPool => {
    const p = pools[String(n)] ?? {};
    const seen = new Set<string>();
    const sets = (n === 1 || !Array.isArray(p.sets) ? [] : p.sets.map(ids)).filter((s) => {
      const key = [...s].sort().join();
      return s.length === n && !seen.has(key) && !!seen.add(key);
    });
    return { products: ids(p.products), sets, bundles: ids(p.bundles) };
  };
  return {
    on: r.on === true,
    title: text(r, "title", d.title, 80), titleAr: text(r, "titleAr", d.titleAr, 80),
    subtitle: text(r, "subtitle", d.subtitle), subtitleAr: text(r, "subtitleAr", d.subtitleAr),
    offers: r.offers === true,
    choices: whole(r.choices, 1, MAX_CHOICES, d.choices),
    limit: whole(r.limit, 1, 20, d.limit),
    percent: whole(r.percent, 0, 90, d.percent),
    celebrate: text(r, "celebrate", d.celebrate), celebrateAr: text(r, "celebrateAr", d.celebrateAr),
    pack: {
      image: /^(https:\/\/|\/)/.test(image) ? image : "",
      title: text(pack, "title", d.pack.title, 80), titleAr: text(pack, "titleAr", d.pack.titleAr, 80),
      text: typeof pack.text === "string" ? pack.text.trim().slice(0, 300) : d.pack.text,
      textAr: typeof pack.textAr === "string" ? pack.textAr.trim().slice(0, 300) : d.pack.textAr,
      note: pack.note !== false,
    },
    pools: { 1: pool(1), 2: pool(2), 3: pool(3) },
    colors: Object.fromEntries(Object.entries((r.colors && typeof r.colors === "object" ? r.colors : {}) as Record<string, unknown>).filter((e): e is [string, Metal] => isMetal(e[1]))),
    kinds: Object.fromEntries(Object.entries((r.kinds && typeof r.kinds === "object" ? r.kinds : {}) as Record<string, unknown>).filter((e): e is [string, GlowKind] => isKind(e[1]))),
    range: { low: whole(range.low, 1, 1e6, d.range.low), high: whole(range.high, 1, 1e6, d.range.high) },
  };
}

/** Is there anything in this pool? */
export const poolFilled = (p: GlowPool) => p.products.length + p.sets.length + p.bundles.length > 0;
/** Can customers use it: it is turned on and there is something to spin for */
export const glowOpen = (s: GlowSettings) => s.on && PIECE_COUNTS.some((n) => poolFilled(s.pools[n]));

/**
 * What the pieces of a match cost after the "For Myself" discount (the shop and the order use the same line).
 * The price of the whole match is rounded down (523.65 -> 520), then shared between its pieces.
 */
export const glowUnits = (prices: number[], percent: number): number[] =>
  percent > 0 ? allocateBundle(prices, salePrice(prices.reduce((a, b) => a + b, 0), percent)) : prices;

/**
 * The email as the spins are counted: small letters, and "sara+2@…" or "s.ara@gmail.com" are the same person as
 * "sara@…". null = it isn't an email address.
 */
export function glowEmail(raw: unknown): string | null {
  const e = String(raw ?? "").trim().toLowerCase();
  if (e.length > 254 || e.includes("..") || !/^[^\s@,;:<>()"]+@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*\.[a-z]{2,}$/.test(e)) return null;
  const [name, host] = [e.slice(0, e.lastIndexOf("@")), e.slice(e.lastIndexOf("@") + 1)];
  if (name.startsWith(".") || name.endsWith(".")) return null;
  let own = name.split("+")[0] || name;
  if (host === "gmail.com" || host === "googlemail.com") own = own.replace(/\./g, "");
  return own ? `${own}@${host}` : null;
}

/** The name for the gift card, as it is printed on the order */
export const cleanName = (raw: unknown) => String(raw ?? "").replace(/[\p{C}<>]/gu, " ").replace(/\s+/g, " ").trim().slice(0, 40);
