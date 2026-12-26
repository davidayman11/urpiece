import type { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";
import { SITE_URL } from "@/lib/site-url";

// built when asked for, so new products show up without a new deploy
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [products, bundles, categories] = await Promise.all([
    prisma.product.findMany({ where: { isActive: true }, select: { slug: true, updatedAt: true } }),
    prisma.bundle.findMany({ where: { isActive: true }, select: { slug: true, updatedAt: true } }),
    prisma.category.findMany({ where: { isActive: true }, select: { slug: true } }),
  ]);
  return [
    ...["", "/shop", "/bundles", "/about", "/contact"].map((p) => ({ url: `${SITE_URL}${p}` })),
    ...categories.map((c) => ({ url: `${SITE_URL}/shop?category=${encodeURIComponent(c.slug)}` })),
    ...products.map((p) => ({ url: `${SITE_URL}/product/${encodeURIComponent(p.slug)}`, lastModified: p.updatedAt })),
    ...bundles.map((b) => ({ url: `${SITE_URL}/bundle/${encodeURIComponent(b.slug)}`, lastModified: b.updatedAt })),
  ];
}
