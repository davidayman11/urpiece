import { cache } from "react";
import { prisma } from "@/lib/prisma";
import { parseJson } from "@/lib/utils";

/** The home page's main photo: used in link previews of pages that have no photo of their own. */
export const sharePhoto = cache(async (): Promise<string | undefined> => {
  // a link preview without a photo is fine; a page that fails because of one is not
  const hero = await prisma.siteSection
    .findFirst({ where: { pageSlug: "home", type: "hero" }, select: { content: true } })
    .catch(() => null);
  return hero ? parseJson<Record<string, string>>(hero.content, {}).image || undefined : undefined;
});
