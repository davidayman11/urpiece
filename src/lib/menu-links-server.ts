import type { Lang } from "@/lib/lang";
import { stripRich } from "@/lib/rich";
import { getLinkTargets, type LinkTargets } from "@/lib/link-targets";
import { loadGlow } from "@/lib/glow/server";
import { glowOpen } from "@/lib/glow/settings";
import { L } from "@/lib/localize";
import { getTextRows, getTexts } from "@/lib/texts/server";
import { parseMenuLinks, type MenuLink } from "@/lib/menu-links";

const FIRST = ["necklaces", "earrings", "rings", "bracelets"];
const PAGE_NAMES: Record<string, string> = {
  "/": "nav.menu.home", "/shop": "nav.menu.shop", "/bundles": "nav.menu.bundles",
  "/about": "nav.menu.about", "/contact": "nav.menu.contact", "/orders": "nav.menu.orders",
};

/**
 * The menu before the admin changes it: the four links it always had, with the words typed for them in Site Text.
 * A link that was renamed to another collection ("Earrings" to "Sets") leads to the collection it names.
 */
export async function defaultMenuLinks(targets: LinkTargets): Promise<MenuLink[]> {
  const rows = await getTextRows();
  const text = (key: string) => rows.find((r) => r.key === key)?.value || "";
  return FIRST.map((slug) => {
    const label = text(`nav.drawer.${slug}`);
    const said = stripRich(label).trim().toLowerCase();
    const named = said ? targets.collections.find((c) => c.live && c.label.trim().toLowerCase() === said) : undefined;
    return { url: named?.value ?? `/shop?category=${slug}`, label, label_ar: text(`ar:nav.drawer.${slug}`) };
  });
}

/** What the phone menu shows, in the visitor's language. Hidden and deleted collections are left out. */
export async function getMenuLinks(raw: string | undefined, lang: Lang): Promise<{ href: string; label: string }[]> {
  const saved = parseMenuLinks(raw);
  if (saved?.length === 0) return [];
  const [targets, texts, glow] = await Promise.all([
    getLinkTargets({ withBundles: !!saved?.some((l) => l.url.startsWith("/bundle/")) }), getTexts(lang),
    saved?.some((l) => l.url === "/spin") ? loadGlow() : null, // its name is the title the admin gave it
  ]);
  const links = saved ?? (await defaultMenuLinks(targets));
  const known = [...targets.collections, ...targets.bundles];
  return links.flatMap(({ url, label, label_ar }) => {
    if (url === "/spin") return glow && glowOpen(glow) ? [{ href: url, label: (lang === "ar" && label_ar.trim()) || label.trim() || L(lang, glow.title, glow.titleAr) }] : [];
    const page = PAGE_NAMES[url], target = known.find((k) => k.value === url);
    if (!page && !target?.live) return [];
    const name = target?.label ?? texts[page]; // the page names are already in the visitor's language
    const own = lang === "ar" ? label_ar.trim() || target?.labelAr || (page && name) || label.trim() : label.trim();
    return [{ href: url, label: own || name }];
  });
}
