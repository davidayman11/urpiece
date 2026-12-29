/** "Spin Your Glow": what the admin decides (Admin > Spin Your Glow). Kept as JSON in SiteSetting "glow". */

export type Metal = "gold" | "silver" | "mixed";
export type GlowColor = "gold" | "silver" | "all";
export type GlowPurpose = "gift" | "self";
export type PieceCount = 1 | 2 | 3;
export const PIECE_COUNTS: PieceCount[] = [1, 2, 3];

/** What can come up when a customer asks for this many pieces. Nothing outside it is ever shown. */
export interface GlowPool {
  /** products (for 2 or 3 pieces: the site puts these together) */
  products: string[];
  /** combinations made in the admin: lists of product ids */
  sets: string[][];
  /** ready-made bundles with exactly this many pieces */
  bundles: string[];
}

export interface GlowSettings {
  on: boolean;
  title: string; titleAr: string;
  subtitle: string; subtitleAr: string;
  /** spins a day for one email */
  limit: number;
  /** % off for "For Myself" */
  percent: number;
  celebrate: string; celebrateAr: string;
  pack: { image: string; title: string; titleAr: string; text: string; textAr: string; /** the name + gift card preview */ note: boolean };
  pools: Record<PieceCount, GlowPool>;
  /** the colour of products whose name and options don't say it (product id -> colour) */
  colors: Record<string, Metal>;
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
  subtitle: "Set your vibe & budget, get 3 curated matches.", subtitleAr: "حددي ذوقكِ وميزانيتكِ، ونختار لكِ 3 اقتراحات منسّقة.",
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
  range: { low: 100, high: 3000 },
};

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
    if (typeof v !== "string") return def;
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
    range: { low: whole(range.low, 1, 1e6, d.range.low), high: whole(range.high, 1, 1e6, d.range.high) },
  };
}

/** Is there anything in this pool? */
export const poolFilled = (p: GlowPool) => p.products.length + p.sets.length + p.bundles.length > 0;

/** One piece of a match after the "For Myself" discount (the shop and the order use the same line) */
export const glowUnit = (price: number, percent: number) => (percent > 0 ? Math.round(price * (100 - percent)) / 100 : price);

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
