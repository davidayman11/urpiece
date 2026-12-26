import Link from "next/link";
import Image from "next/image";
import { formatPrice } from "@/lib/utils";
import { summarizeBundle, type BundleView } from "@/lib/bundles";
import { coverImage } from "@/lib/product-images";
import { Txt } from "@/components/store/TextsProvider";
import { getLang } from "@/lib/lang-server";
import { L } from "@/lib/localize";
import { makeRays } from "@/lib/rays";

/** The mark in small, with one lit ray for each piece in the bundle. */
function PieceRays({ n }: { n: number }) {
  return (
    <svg viewBox="-7 -17 24 34" width="17" height="24" className="shrink-0 rtl:-scale-x-100" aria-hidden="true">
      {makeRays(8, 6, 9).map((r, i) => <line key={i} {...r} stroke="var(--rose)" strokeWidth="1.5" strokeLinecap="round" opacity={i < n ? 1 : 0.25} />)}
    </svg>
  );
}

/** The photos of the pieces laid side by side: 1 full, 2 halves, 3 one large + two, 4 a square of four. */
export default async function BundleCard({ bundle, wide = false, page = false, first = false }: { bundle: BundleView; wide?: boolean; /** in the grid of the offers page */ page?: boolean; first?: boolean }) {
  const lang = await getLang();
  const name = L(lang, bundle.name, bundle.nameAr);
  const s = summarizeBundle(bundle);
  const pct = s.listTotal > 0 ? Math.round((s.savings / s.listTotal) * 100) : 0;
  const photos = bundle.image ? [bundle.image] : bundle.items.map((it) => coverImage(it.product.images, it.product.variants)).filter(Boolean).slice(0, 4);
  const pieces = bundle.mode === "PICK" ? bundle.pickMax ?? 0 : bundle.items.length;
  const half = photos.length > 1;
  const sizes = wide
    ? half ? "(min-width: 768px) 320px, 25vw" : "(min-width: 768px) 640px, 50vw"
    : page ? half ? "(min-width: 768px) 150px, 23vw" : "(min-width: 1024px) 290px, (min-width: 768px) 31vw, 46vw"
    : half ? "(min-width: 768px) 160px, 32vw" : "(min-width: 768px) 300px, 62vw";
  const H = page ? "h2" : "h3";
  return (
    <Link href={`/bundle/${bundle.slug}`} className="block relative card-press">
      <div className={`relative overflow-hidden bg-[var(--cream-dark)] grid gap-[3px] ${s.inStock ? "" : "is-out"} ${wide ? "aspect-[4/5] md:aspect-[5/4]" : "aspect-[4/5]"} ${half ? "grid-cols-2" : ""} ${photos.length > 2 ? "grid-rows-2" : ""}`}>
        {photos.map((src, i) => (
          <div key={i} className={`relative ${photos.length === 3 && i === 0 ? "row-span-2" : ""}`}>
            <Image src={src} alt={photos.length === 1 ? name : ""} fill sizes={sizes} className="object-cover" {...(first ? { preload: true, fetchPriority: "high" as const } : {})} />
          </div>
        ))}
        <span className="shade" />
      </div>
      {pct > 0 && s.inStock && <span className="sticker" dir="ltr">-{pct}%</span>}
      <div className="pt-3">
        <H className={`font-serif leading-[1.15] text-[var(--dark)] line-clamp-2 ${wide ? "text-[1.25rem] md:text-[1.8rem]" : "text-[1.12rem]"}`}>{name}</H>
        <p className="mt-1 flex items-center gap-2 text-[0.92rem] text-[var(--rose-ink)]">
          <PieceRays n={pieces} />
          {bundle.mode === "PICK" ? <Txt k="bundle.card.pick" vars={{ max: bundle.pickMax ?? 0 }} /> : <Txt k="bundle.card.pieces" vars={{ count: bundle.items.length }} />}
        </p>
        <p className="mt-1 flex flex-wrap items-baseline gap-x-2 text-[0.95rem] text-[var(--dark-muted)] tabular-nums">
          <span>{s.hasChoice && bundle.priceType === "PERCENT" && bundle.mode !== "PICK" ? <><Txt k="bundle.card.from" />{" "}</> : ""}
          {formatPrice(s.price)}</span>
          {s.savings > 0 && <s className="text-[0.85rem] text-[var(--muted-ink)]">{formatPrice(s.listTotal)}</s>}
          {!s.inStock && <span className="text-[0.85rem] text-[var(--rose-ink)]"><Txt k="bundle.card.outOfStock" /></span>}
        </p>
      </div>
    </Link>
  );
}
