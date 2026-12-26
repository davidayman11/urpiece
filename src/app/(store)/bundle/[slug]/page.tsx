import { notFound } from "next/navigation";
import Image from "next/image";
import { cache } from "react";
import { pageMeta } from "@/lib/seo";
import { prisma } from "@/lib/prisma";
import { coverImage } from "@/lib/product-images";
import BundleBuyBox, { type BuyItem } from "@/components/store/BundleBuyBox";
import { bundleInclude } from "@/lib/bundle-include";
import { getT } from "@/lib/texts/server";
import { getLang } from "@/lib/lang-server";
import { L } from "@/lib/localize";
import type { Metadata } from "next";

import { Txt } from "@/components/store/TextsProvider";
export const dynamic = "force-dynamic";

interface Props { params: Promise<{ slug: string }> }

const getBundle = cache((slug: string) => prisma.bundle.findUnique({ where: { slug }, include: bundleInclude }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const t = await getT();
  const lang = await getLang();
  const b = await getBundle(slug);
  if (!b || !b.isActive) return { title: t("bundle.page.metaFallback"), robots: { index: false } };
  const name = L(lang, b.name, b.nameAr);
  const first = b.items[0]?.product;
  return pageMeta({
    title: name,
    description: [name, L(lang, b.description, b.descriptionAr) || b.items.map((it) => L(lang, it.product.name, it.product.nameAr)).join(", ")].join(": "),
    path: `/bundle/${slug}`,
    image: b.image || (first && coverImage(first.images, first.variants)),
  });
}

export default async function BundlePage({ params }: Props) {
  const { slug } = await params;
  const t = await getT();
  const lang = await getLang();
  const bundle = await getBundle(slug);
  if (!bundle || !bundle.isActive || bundle.items.length === 0) notFound();

  const items: BuyItem[] = bundle.items.map((it) => ({
    id: it.id,
    productName: it.product.name,
    productNameAr: it.product.nameAr,
    slug: it.product.slug,
    image: coverImage(it.product.images, it.product.variants),
    fixedVariantId: it.variantId,
    variants: it.product.variants.filter((v) => v.isActive),
  }));
  const bName = L(lang, bundle.name, bundle.nameAr);
  const bDesc = L(lang, bundle.description, bundle.descriptionAr);
  const cover = bundle.image || items[0]?.image || "";

  const photos = bundle.image ? [bundle.image] : [...new Set(items.map((it) => it.image).filter(Boolean))].slice(0, 4);

  return (
    <div data-font-area="bundles" className="pt-[60px] pb-20 md:pb-28">
      <div className="max-w-7xl mx-auto md:px-[1.35rem] md:pt-6 grid md:grid-cols-[1.08fr_1fr] gap-7 md:gap-12 lg:gap-20 items-start">
        <div className={`gallery relative aspect-[4/5] bg-[var(--cream-dark)] overflow-hidden grid gap-1 ${photos.length > 1 ? "grid-cols-2" : ""} ${photos.length > 2 ? "grid-rows-2" : ""}`}>
          {photos.map((src, i) => (
            <div key={src} className={`relative ${photos.length === 3 && i === 0 ? "row-span-2" : ""}`}>
              <Image src={src} alt={i === 0 ? bName : ""} fill sizes={photos.length > 1 ? "(min-width: 768px) 300px, 50vw" : "(min-width: 768px) 50vw, 100vw"} className="object-cover" preload={i === 0} />
            </div>
          ))}
        </div>
        <div className="px-[1.35rem] md:px-0 md:pt-6">
          <p className="eyebrow mb-2">{bundle.mode === "PICK" ? <Txt k="bundle.page.pick" vars={{ max: bundle.pickMax, count: bundle.items.length }} /> : <Txt k="bundle.page.pieces" vars={{ count: bundle.items.length }} />}</p>
          <h1 className="font-serif text-[2.6rem] md:text-[3.6rem] font-light text-[var(--dark)] leading-[1] tracking-[-0.012em] text-balance">{bName}</h1>
          {bDesc && <p className="mt-5 text-base text-[var(--dark-muted)] leading-relaxed whitespace-pre-line max-w-[56ch]">{bDesc}</p>}
          <BundleBuyBox bundle={{ id: bundle.id, name: bundle.name, nameAr: bundle.nameAr, image: cover, priceType: bundle.priceType, priceValue: bundle.priceValue, mode: bundle.mode, pickMin: bundle.pickMin, pickMax: bundle.pickMax, items }} />
        </div>
      </div>
    </div>
  );
}
