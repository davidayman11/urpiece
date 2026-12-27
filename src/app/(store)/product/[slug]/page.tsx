import PageSections from "@/components/store/sections/PageSections";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { prisma } from "@/lib/prisma";
import { formatPrice } from "@/lib/utils";
import { cache } from "react";
import Link from "next/link";
import { toCard } from "@/lib/product-card";
import { bestSale } from "@/lib/pricing";
import { getStoreSales } from "@/lib/store-sale";
import { pageMeta } from "@/lib/seo";
import { SITE_URL, jsonLd } from "@/lib/site-url";

export const dynamic = "force-dynamic";
import ProductGallery from "@/components/store/ProductGallery";
import AddToCartButton from "@/components/store/AddToCartButton";
import { VariantSelectionProvider } from "@/components/store/VariantSelection";
import { parseImgs } from "@/lib/product-images";
import { L } from "@/lib/localize";
import { parsePackagingIds } from "@/lib/packaging-input";
import { getLang } from "@/lib/lang-server";
import { getT, getTexts } from "@/lib/texts/server";
import { parseSections } from "@/lib/texts";
import type { Metadata } from "next";

import { Txt } from "@/components/store/TextsProvider";
import RichText from "@/components/RichText";
import ViewTracker from "@/components/store/ViewTracker";
import DefaultRecommended from "@/components/store/sections/DefaultRecommended";
interface Props {
  params: Promise<{ slug: string }>;
}

const getProduct = cache((slug: string) => prisma.product.findUnique({ where: { slug, isActive: true }, include: { variants: { where: { isActive: true } }, category: true } }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [{ slug }, t, lang] = await Promise.all([params, getT(), getLang()]);
  const product = await getProduct(slug);
  if (!product) return { title: t("notFound.title"), robots: { index: false } };
  const name = L(lang, product.name, product.nameAr);
  const card = toCard(product, await getStoreSales());
  const from = card.variants.length ? Math.min(...card.variants.map((v) => bestSale(v.price, card).price)) : 0;
  const about = L(lang, product.description, product.descriptionAr);
  return pageMeta({
    title: name,
    description: [`${name}${from ? ` · ${formatPrice(from)}` : ""}`, about || t("site.description")].join(". "),
    path: `/product/${product.slug}`,
    image: card.images[0],
  });
}

export default async function ProductPage({ params }: Props) {
  const { slug } = await params;
  const t = await getT();
  const lang = await getLang();
  const product = await getProduct(slug);

  if (!product) notFound();

  const chosenPackaging = parsePackagingIds(product.packagingIds);
  const packagingOptions = product.packagingEnabled
    ? await prisma.packagingOption.findMany({ where: { isActive: true, ...(chosenPackaging.length ? { id: { in: chosenPackaging } } : {}) }, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] })
    : [];

  // Count the view once the page has been sent: shoppers never wait for it, and a failed count never breaks the page
  after(() => prisma.product.update({ where: { id: product.id }, data: { views: { increment: 1 } } }).then(() => {}, () => {}));

  const images = parseImgs(product.images);
  const variantImages = Object.fromEntries(product.variants.map((v) => [v.id, parseImgs(v.images)]));
  const totalInventory = product.variants.reduce((s, v) => s + v.inventory, 0);
  const isOutOfStock = totalInventory === 0;
  const isLowStock = !isOutOfStock && totalInventory <= 5;
  const viewCount = product.views + 1;

  // Boxes under the buy button: the two built-in ones, then any the admin added in Site Text
  // (tk / bk = the text names of the two built-in boxes, so their font / bold / underline from Site Text apply)
  const sections: { title: string; body: string; tk?: string; bk?: string }[] = [
    { title: t("product.shipping.title"), body: t("product.shipping.body"), tk: "product.shipping.title", bk: "product.shipping.body" },
    { title: t("product.care.title"), body: t("product.care.body"), tk: "product.care.title", bk: "product.care.body" },
    ...parseSections((await getTexts())["product.extraSections"]),
  ].filter((x) => x.title || x.body);

  const name = L(lang, product.name, product.nameAr);
  const card = toCard(product, await getStoreSales());
  const shopPrices = card.variants.map((v) => bestSale(v.price, card).price);
  const url = `${SITE_URL}/product/${product.slug}`;
  const about = L(lang, product.description, product.descriptionAr);
  const crumbs = [
    { name: t("nav.menu.shop"), item: `${SITE_URL}/shop` },
    ...(product.category ? [{ name: L(lang, product.category.name, product.category.nameAr), item: `${SITE_URL}/shop?category=${product.category.slug}` }] : []),
    { name, item: url },
  ];
  const data = [
    {
      "@context": "https://schema.org", "@type": "Product", name, url, brand: { "@type": "Brand", name: "UrPiece" },
      image: [...new Set([...images, ...Object.values(variantImages).flat()])].slice(0, 6),
      ...(about ? { description: about } : {}),
      ...(shopPrices.length ? {
        offers: {
          "@type": "AggregateOffer", priceCurrency: "EGP", lowPrice: Math.min(...shopPrices), highPrice: Math.max(...shopPrices), offerCount: shopPrices.length,
          availability: `https://schema.org/${isOutOfStock ? "OutOfStock" : "InStock"}`, url,
        },
      } : {}),
    },
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: crumbs.map((c, i) => ({ "@type": "ListItem", position: i + 1, ...c })) },
  ];

  return (
    <div data-font-area="product" className="pt-[60px] pb-12">
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(data)} />
      <PageSections page="product" targetId={product.id} position="top" />
      <div className="max-w-7xl mx-auto md:px-[1.35rem] md:pt-6">
        <VariantSelectionProvider initialVariantId={(product.variants.find((v) => v.inventory > 0) ?? product.variants[0])?.id || ""}>
        <div className="grid grid-cols-1 md:grid-cols-[1.08fr_1fr] gap-7 md:gap-12 lg:gap-20">
          <div className="gallery">
            <ProductGallery productId={product.id} images={images} variantImages={variantImages} name={name} variants={product.variants} />
          </div>

          <div className="px-[1.35rem] md:px-0 md:pt-6">
            {product.category && (
              <Link href={`/shop?category=${product.category.slug}`} className="eyebrow inline-flex items-center min-h-11">{L(lang, product.category.name, product.category.nameAr)}</Link>
            )}
            <h1 className="font-serif text-[2.6rem] md:text-[3.6rem] font-light text-[var(--dark)] leading-[1] tracking-[-0.012em] text-balance">{name}</h1>

            <div className="mt-4 flex items-center gap-x-5 gap-y-1 flex-wrap text-[0.95rem]">
              {isOutOfStock ? <span className="font-medium text-[var(--dark)]"><Txt k="product.outOfStock" /></span>
                : isLowStock ? <span className="font-medium text-[var(--rose-ink)]"><Txt k="product.lowStock" vars={{ count: totalInventory }} /></span> : null}
              <span className="text-[var(--muted-ink)] tabular-nums">{viewCount.toLocaleString("en-US")} {viewCount === 1 ? <Txt k="product.viewSingular" /> : <Txt k="product.viewPlural" />}</span>
            </div>

            <AddToCartButton sales={{ sale: card.sale, saleType: card.saleType, storeSale: card.storeSale }} product={product as Parameters<typeof AddToCartButton>[0]["product"]} packaging={packagingOptions.map((o) => ({ id: o.id, name: o.name, nameAr: o.nameAr, image: o.image, price: o.price, freeAbove: o.freeAbove, minItemPrice: o.minItemPrice }))} />

            {about && <p className="mt-9 text-base text-[var(--dark-muted)] leading-relaxed whitespace-pre-line max-w-[56ch]">{about}</p>}

            <div className="mt-8">
              {sections.map((sec, i) => (
                <details key={i} className="fold group">
                  <summary>
                    <span>{sec.tk ? <Txt k={sec.tk} /> : <RichText text={sec.title} />}</span>
                    <svg width="18" height="18" viewBox="-9 -9 18 18" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" aria-hidden="true"><path d="M-7 0H7" /><path d="M0-7V7" className="transition-transform duration-500 group-open:rotate-90" /></svg>
                  </summary>
                  <p>{sec.bk ? <Txt k={sec.bk} /> : <RichText text={sec.body} />}</p>
                </details>
              ))}
            </div>
          </div>
        </div>
        </VariantSelectionProvider>
      </div>
      <ViewTracker productId={product.id} />
      <DefaultRecommended page="product" currentProductId={product.id} />
      <PageSections page="product" targetId={product.id} position="bottom" />
    </div>
  );
}
