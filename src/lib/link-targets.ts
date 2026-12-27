import { prisma } from "@/lib/prisma";

export interface LinkTarget {
  label: string;
  labelAr?: string;
  value: string;
  /** false = shoppers can't open it right now (hidden, or a bundle with nothing in it) */
  live: boolean;
}
export interface LinkTargets {
  collections: LinkTarget[];
  bundles: LinkTarget[];
}

/** Every collection and bundle a button can lead to, read from the database each time so new ones show up by themselves. */
export async function getLinkTargets({ withBundles = true } = {}): Promise<LinkTargets> {
  const [collections, bundles] = await Promise.all([
    prisma.category.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { name: true, nameAr: true, slug: true, isActive: true },
    }),
    withBundles
      ? prisma.bundle.findMany({
          orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
          select: { name: true, nameAr: true, slug: true, isActive: true, _count: { select: { items: true } } },
        })
      : [],
  ]);
  return {
    collections: collections.map((c) => ({ label: c.name, labelAr: c.nameAr?.trim() || undefined, value: `/shop?category=${encodeURIComponent(c.slug)}`, live: c.isActive })),
    bundles: bundles.map((b) => ({ label: b.name, labelAr: b.nameAr?.trim() || undefined, value: `/bundle/${encodeURIComponent(b.slug)}`, live: b.isActive && b._count.items > 0 })),
  };
}
