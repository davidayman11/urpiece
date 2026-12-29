import type { Lang } from "@/lib/lang";
import { prisma } from "@/lib/prisma";
import { stripRich } from "@/lib/rich";
import { parseJson } from "@/lib/utils";
import { getLinkTargets, type LinkTarget } from "@/lib/link-targets";
import { loadGlow } from "@/lib/glow/server";
import { glowOpen } from "@/lib/glow/settings";
import { getTexts } from "@/lib/texts/server";
import { DEFAULT_HEADER, HEADER_KEY, PAGE_NAMES, cleanLabel, normalizeHeader, type HeaderItem, type HeaderLink } from "@/lib/header-links";

async function loadHeader(): Promise<HeaderLink[]> {
  const row = await prisma.siteSetting.findUnique({ where: { key: HEADER_KEY } });
  return (row && normalizeHeader(parseJson<unknown>(row.value, null))) || DEFAULT_HEADER;
}

/** a link to one collection or one bundle, which can be hidden or deleted later */
const ONE_THING = /^\/(shop\?category=[^&#]+|bundle\/[^/?#]+)$/;

/** The names the shop itself has for where these links lead, and whether customers can open it right now */
async function lookUp(urls: string[]): Promise<(url: string) => { name: string; nameAr: string; k?: string; live: boolean }> {
  const [en, ar, targets, glow, bundles] = await Promise.all([
    getTexts("en"), getTexts("ar"),
    urls.some((u) => ONE_THING.test(u)) ? getLinkTargets({ withBundles: urls.some((u) => u.startsWith("/bundle/")) }) : null,
    urls.includes("/spin") ? loadGlow() : null,
    urls.includes("/bundles") ? prisma.bundle.count({ where: { isActive: true } }) : 0,
  ]);
  const known: LinkTarget[] = targets ? [...targets.collections, ...targets.bundles] : [];
  return (url) => {
    const k = PAGE_NAMES[url];
    if (k) return { name: stripRich(en[k] ?? ""), nameAr: stripRich(ar[k] ?? ""), k, live: url !== "/bundles" || bundles > 0 };
    if (url === "/spin" && glow) return { name: glow.title, nameAr: glow.titleAr, live: glowOpen(glow) };
    const one = known.find((x) => x.value === url);
    return { name: one?.label.trim() ?? "", nameAr: one?.labelAr ?? "", live: one ? one.live : !ONE_THING.test(url) };
  };
}

/** What the header shows, in the visitor's language. Links to something that is hidden or turned off are left out. */
export async function getHeaderItems(lang: Lang): Promise<HeaderItem[]> {
  const links = (await loadHeader()).filter((l) => l.on && l.url);
  const about = await lookUp(links.map((l) => l.url));
  return links.flatMap(({ id, url, label, label_ar, newTab, where, look }) => {
    const { name, nameAr, k, live } = about(url);
    const own = lang === "ar" ? label_ar : label;
    const text = own || (lang === "ar" ? nameAr || label : "") || name;
    return live && text ? [{ id, href: url, label: text, k: own ? undefined : k, newTab, where, look }] : [];
  });
}

export interface HeaderForm {
  links: HeaderLink[];
  /** the header as it was before any change */
  original: HeaderLink[];
}

/** For the admin: the same list with the names filled in, so every link shows the words customers see */
export async function headerForm(): Promise<HeaderForm> {
  const links = await loadHeader();
  const about = await lookUp([...links, ...DEFAULT_HEADER].map((l) => l.url));
  const fill = (l: HeaderLink): HeaderLink => { const a = about(l.url); return { ...l, label: l.label || cleanLabel(a.name), label_ar: l.label_ar || cleanLabel(a.nameAr) }; };
  return { links: links.map(fill), original: DEFAULT_HEADER.map(fill) };
}

/** Save the list. A text that is just the page's own name is not kept, so it still follows Site Text and renamed collections. */
export async function saveHeader(links: HeaderLink[]): Promise<{ error: string } | HeaderForm> {
  const about = await lookUp(links.map((l) => l.url));
  const kept: HeaderLink[] = [];
  for (const [i, l] of links.entries()) {
    const { name, nameAr } = about(l.url);
    if (!l.url) return { error: `${l.label ? `"${l.label}"` : `Link ${i + 1}`} needs a link that works, like /shop or https://instagram.com/urpiece` };
    if (!l.label && !name) return { error: `Write the text for the link to ${l.url}` };
    kept.push({ ...l, label: l.label === cleanLabel(name) ? "" : l.label, label_ar: l.label_ar === cleanLabel(nameAr) ? "" : l.label_ar });
  }
  const value = JSON.stringify(kept);
  await prisma.siteSetting.upsert({ where: { key: HEADER_KEY }, update: { value }, create: { key: HEADER_KEY, value } });
  return headerForm();
}
