/** One link or button of the header (Admin > Header Navigation). The list is kept as JSON in SiteSetting "header_links". */
export interface HeaderLink {
  id: string;
  /** empty = the page's own name: its words in Site Text, or the name of the collection or bundle */
  label: string;
  label_ar: string;
  url: string;
  newTab: boolean;
  /** shown in the header at all */
  on: boolean;
  where: HeaderWhere;
  look: "link" | "button";
}
export type HeaderWhere = "all" | "desktop" | "phone";

/** One of them as the header draws it, in the visitor's language */
export interface HeaderItem {
  id: string;
  href: string;
  label: string;
  /** the Site Text key its words come from, so a font chosen there still counts */
  k?: string;
  newTab: boolean;
  where: HeaderWhere;
  look: HeaderLink["look"];
}

export const HEADER_KEY = "header_links";
export const MAX_HEADER_LINKS = 20;
export const MAX_LABEL = 40;

/** The pages of the shop that have a name of their own in Site Text */
export const PAGE_NAMES: Record<string, string> = {
  "/": "nav.menu.home", "/shop": "nav.menu.shop", "/bundles": "nav.menu.bundles",
  "/about": "nav.menu.about", "/contact": "nav.menu.contact", "/orders": "nav.menu.orders",
};

/** The header before the admin changes it. On a computer the logo is the way home, and orders are under the account. */
export const DEFAULT_HEADER: HeaderLink[] = Object.keys(PAGE_NAMES).map((url) => ({
  id: url.slice(1) || "home", label: "", label_ar: "", url, newTab: false, on: true, where: url === "/" || url === "/orders" ? "phone" : "all", look: "link",
}));

/** The same for customers when the list can't be read: a header with its usual pages is better than no page */
export const DEFAULT_ITEMS: HeaderItem[] = DEFAULT_HEADER.map(({ id, url, newTab, where, look }) => ({ id, href: url, label: "", k: PAGE_NAMES[url], newTab, where, look }));

/** Does it leave the shop (another site, an email address, a phone number)? */
export const isOutside = (url: string) => /^[a-z][a-z0-9+.-]*:/i.test(url);

/** What was typed as a link, made into one that works: "shop" -> "/shop", "instagram.com/x" -> "https://…". "" = it can't be a link */
export function cleanUrl(raw: unknown): string {
  const s = String(raw ?? "").trim().replace(/\\/g, "/");
  if (!s || s.length > 1000 || /[\u0000-\u001f<>]/.test(s)) return "";
  if (s.startsWith("//")) return `https:${s}`;
  if (/^[/#]/.test(s)) return s;
  if (isOutside(s)) return /^(https?:\/\/[^/]|mailto:.|tel:.|sms:.|whatsapp:.)/i.test(s) ? s : ""; // never "javascript:"
  if (/^[^@/\s]+@[^@/\s]+\.[^@/\s]+$/.test(s)) return `mailto:${s}`;
  return /^[\w-]+(\.[\w-]+)+(:\d+)?([/?#]|$)/.test(s) ? `https://${s}` : `/${s}`;
}

/** A label as it is kept: one line, not too long */
export const cleanLabel = (raw: unknown) => (typeof raw === "string" ? raw.replace(/\s+/g, " ").trim().slice(0, MAX_LABEL) : "");

/** Whatever was saved or sent, made safe. null = it isn't a list */
export function normalizeHeader(raw: unknown): HeaderLink[] | null {
  if (!Array.isArray(raw)) return null;
  const ids = new Set<string>();
  return raw.slice(0, MAX_HEADER_LINKS).map((x, i) => {
    const o = (x && typeof x === "object" ? x : {}) as Record<string, unknown>;
    let id = typeof o.id === "string" && o.id ? o.id.slice(0, 60) : `link-${i}`;
    if (ids.has(id)) id = `${id}-${i}`;
    ids.add(id);
    return {
      id, label: cleanLabel(o.label), label_ar: cleanLabel(o.label_ar), url: cleanUrl(o.url), newTab: o.newTab === true, on: o.on !== false,
      where: o.where === "desktop" || o.where === "phone" ? o.where : "all", look: o.look === "button" ? "button" : "link",
    };
  });
}
