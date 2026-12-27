import PageSections from "@/components/store/sections/PageSections";
import { prisma } from "@/lib/prisma";
import ProductCard from "@/components/store/ProductCard";
import ShopFilters from "@/components/store/ShopFilters";
import Rays from "@/components/store/Rays";
import { getT } from "@/lib/texts/server";
import { L } from "@/lib/localize";
import { getLang } from "@/lib/lang-server";
import { toCard, type CardProduct } from "@/lib/product-card";
import { bestSale } from "@/lib/pricing";
import { getStoreSales } from "@/lib/store-sale";
import { pageMeta } from "@/lib/seo";
import { sharePhoto } from "@/lib/share-photo";
import { Txt } from "@/components/store/TextsProvider";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";

interface Props {
  searchParams: Promise<{ category?: string; q?: string; sort?: string }>;
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const [{ category, q }, t, lang] = await Promise.all([searchParams, getT(), getLang()]);
  const cat = category ? await prisma.category.findFirst({ where: { slug: category, isActive: true } }) : null;
  const name = cat ? L(lang, cat.name, cat.nameAr) : t("shop.meta.title");
  const meta = pageMeta({
    title: name,
    description: cat ? t("shop.meta.categoryDescription", { category: name }) : t("shop.meta.description"),
    path: cat ? `/shop?category=${cat.slug}` : "/shop",
    image: cat?.image || (await sharePhoto()),
  });
  return q ? { ...meta, robots: { index: false, follow: true } } : meta; // search results are not pages of their own
}

/** what the shopper pays for the cheapest option */
const lowest = (p: CardProduct) => (p.variants.length ? Math.min(...p.variants.map((v) => bestSale(v.price, p).price)) : Infinity);

export default async function ShopPage({ searchParams }: Props) {
  const [{ category, q, sort }, lang] = await Promise.all([searchParams, getLang()]);

  const [categories, everything] = await Promise.all([
    prisma.category.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } }),
    prisma.product.findMany({ where: { isActive: true }, select: { categoryId: true, categoryIds: true } }),
  ]);
  const counts = Object.fromEntries(categories.map((c) => [c.id, everything.filter((p) => p.categoryId === c.id || p.categoryIds.includes(`"${c.id}"`)).length]));
  const selected = category ? categories.find((c) => c.slug === category) : undefined;

  const found = await prisma.product.findMany({
    where: {
      isActive: true,
      ...(selected ? { OR: [{ categoryId: selected.id }, { categoryIds: { contains: `"${selected.id}"` } }] } : {}),
      ...(q ? { AND: [{ OR: [{ name: { contains: q, mode: "insensitive" as const } }, { nameAr: { contains: q, mode: "insensitive" as const } }] }] } : {}),
    },
    include: { variants: { where: { isActive: true } } },
    orderBy: { createdAt: "desc" },
  });
  const sales = await getStoreSales();
  const products = found.map((p) => toCard(p, sales));
  if (sort === "price-asc") products.sort((a, b) => lowest(a) - lowest(b));
  if (sort === "price-desc") products.sort((a, b) => lowest(b) - lowest(a));

  const count = products.length === 1 ? <Txt k="shop.count.one" vars={{ count: 1 }} /> : <Txt k="shop.count.many" vars={{ count: products.length }} />;

  return (
    <div data-font-area="shop" className="min-h-screen">
      {/* one ray for every piece on the page */}
      <header className="page-head">
        <h1 className="font-serif page-title">
          <span className="relative">
            {q ? `“${q}”` : selected ? L(lang, selected.name, selected.nameAr) : <Txt k="shop.banner.title" />}
            {products.length > 0 && <Rays key={`${category}-${q}`} count={products.length} grow="load" last={-34} inner={0.78} reach={products.length > 8 ? 0.9 : 0.8} />}
          </span>
        </h1>
        <p className="eyebrow mt-4">{count}</p>
      </header>

      {selected ? <PageSections page="category" targetId={selected.id} position="top" /> : <PageSections page="shop" position="top" />}

      <ShopFilters
        categories={categories.map((c) => ({ id: c.id, slug: c.slug, name: L(lang, c.name, c.nameAr), count: counts[c.id] }))}
        total={everything.length} selected={selected?.slug} sort={sort} q={q}
      />

      <div className="max-w-7xl mx-auto px-[1.35rem] pt-6 pb-20 md:pb-28">
        {products.length === 0 ? (
          <div className="py-20 max-w-md">
            <p className="font-serif text-3xl text-[var(--dark)] mb-3"><Txt k="shop.empty.title" /></p>
            <p className="text-base text-[var(--dark-muted)]"><Txt k="shop.empty.text" /></p>
          </div>
        ) : (
          <div className="shop-grid">
            {products.map((p, i) => <div key={p.id} className={i > 7 ? "lazy-card" : undefined}><ProductCard product={p} first={i < 2} as="h2" /></div>)}
          </div>
        )}
      </div>
      {selected ? <PageSections page="category" targetId={selected.id} position="bottom" /> : <PageSections page="shop" position="bottom" />}
    </div>
  );
}
