"use client";

import { useEffect, useRef, useState } from "react";
import { useVariantSelection } from "@/components/store/VariantSelection";
import { parseImgs } from "@/lib/product-images";

import { useCartStore } from "@/lib/store/cart";
import { formatPrice, parseJson } from "@/lib/utils";
import { salePrice, saleLabel, activeSaleValue } from "@/lib/pricing";
import { L } from "@/lib/localize";
import { Txt, useLang, useT } from "@/components/store/TextsProvider";
import Image from "next/image";
import Swatches from "@/components/store/Swatches";
import { priceChosenPackaging } from "@/lib/packaging-price";
import type { Product, Variant } from "@prisma/client";

export interface PackagingChoice { id: string; name: string; nameAr: string | null; image: string | null; price: number; freeAbove: number | null; minItemPrice: number | null }

interface Props {
  product: Product & { variants: Variant[] };
  packaging?: PackagingChoice[];
}

export default function AddToCartButton({ product, packaging = [] }: Props) {
  const lang = useLang();
  const t = useT();
  // on a phone a small bar with the price and the button follows once the button itself has scrolled away
  const mainBtn = useRef<HTMLButtonElement>(null);
  const [away, setAway] = useState(false);
  useEffect(() => {
    const el = mainBtn.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setAway(!e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const addItem = useCartStore((s) => s.addItem);
  // The chosen variant is shared with the photo gallery (so the right photos show)
  const shared = useVariantSelection();
  const selectedVariantId = shared?.variantId || product.variants[0]?.id || "";
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  // any number of packages can be chosen (none = no packaging)
  const [packIds, setPackIds] = useState<string[]>([]);
  const togglePack = (id: string) => setPackIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));

  const selectedVariant = product.variants.find((v) => v.id === selectedVariantId);
  const sale = activeSaleValue(product);
  const images = parseJson<string[]>(product.images, []);

  if (product.variants.length === 0) {
    return (
      <div className="mt-8">
        <p className="text-sm text-[var(--muted-ink)]"><Txt k="buy.noVariants" /></p>
      </div>
    );
  }

  const inventory = selectedVariant?.inventory ?? 0;
  const inStock = inventory > 0;
  const isLowStock = inStock && inventory <= 5;

  // price of one package for this item: free when the item costs at least the package's "free above" amount
  const unitNow = selectedVariant ? salePrice(selectedVariant.price, sale, product.saleType) : 0;
  // a package can have a minimum item price: cheaper items do not show it (and a hidden one is never kept in the choice)
  const visiblePackaging = packaging.filter((p) => !p.minItemPrice || unitNow >= p.minItemPrice);
  const chosen = visiblePackaging.filter((p) => packIds.includes(p.id));
  const asChoice = (p: PackagingChoice) => ({ id: p.id, price: p.price, freeAbove: p.freeAbove });
  const priced = priceChosenPackaging(chosen.map(asChoice), unitNow);
  const packTotal = priced.total;
  // how a card is priced: its price once chosen (with the free rules), otherwise its own price / free-above rule
  const priceOf = (p: PackagingChoice) => priced.items.find((x) => x.id === p.id) ?? priceChosenPackaging([asChoice(p)], unitNow).items[0];

  const handleAdd = () => {
    if (!selectedVariant || !inStock) return;
    addItem({
      productId: product.id,
      variantId: selectedVariant.id,
      productName: product.name,
      variantName: selectedVariant.name,
      productNameAr: product.nameAr || undefined,
      variantNameAr: selectedVariant.nameAr || undefined,
      price: salePrice(selectedVariant.price, sale, product.saleType),
      image: parseImgs(selectedVariant.images)[0] || images[0] || "",
      quantity: qty,
      ...(chosen.length
        ? {
            packagingIds: chosen.map((p) => p.id),
            packagingName: chosen.map((p) => p.name).join(", "),
            packagingNameAr: chosen.map((p) => p.nameAr || p.name).join("، "),
            packagingPrice: packTotal,
          }
        : {}),
    });
    setAdded(true);
    setTimeout(() => setAdded(false), 2500);
  };

  const label = !inStock ? <Txt k="buy.soldOut" /> : added ? <Txt k="buy.added" /> : <Txt k="buy.addToCart" />;

  return (
    <div className="mt-7 space-y-5">
      {/* Price */}
      <p className="flex items-center flex-wrap gap-x-3 font-serif text-[2.1rem] leading-none text-[var(--dark)] tabular-nums">
        {selectedVariant ? (
          <>
            <span>{formatPrice(unitNow)}</span>
            {sale > 0 && <s className="text-xl text-[var(--muted-ink)]">{formatPrice(selectedVariant.price)}</s>}
            {sale > 0 && <span className="font-sans text-[0.95rem] font-medium text-[var(--oxblood)]" dir="ltr">{saleLabel(sale, product.saleType)}</span>}
          </>
        ) : "—"}
      </p>

      <Swatches variants={product.variants} fallback={images[0]} className="hidden md:flex pt-1" />

      {/* Stock status */}
      {!inStock && (
        <p className="flex items-center gap-2 text-[0.85rem] text-[var(--muted-ink)] ">
          <span className="w-2 h-2 rounded-full bg-[#8A7E6E] inline-block" />
          <Txt k="buy.variantOutOfStock" />
        </p>
      )}
      {isLowStock && product.variants.length > 1 && (
        <p className="flex items-center gap-2 text-[0.85rem] text-[var(--rose-ink)] ">
          <span className="w-2 h-2 rounded-full bg-[#C4834A] inline-block" />
          <Txt k="buy.lowStock" vars={{ count: inventory }} />
        </p>
      )}

      {/* Packaging (optional, set per product in the admin). Choose any number of packages. */}
      {visiblePackaging.length > 0 && (
        <div className="pt-2">
          <div className="flex items-baseline justify-between gap-3">
            <p className="font-serif text-[1.5rem] leading-tight text-[var(--dark)]"><Txt k="product.packaging.title" /></p>
            {chosen.length > 0 && (
              <span className="text-[0.95rem] text-[var(--rose-ink)] whitespace-nowrap shrink-0 tabular-nums">{packTotal > 0 ? <bdi dir="ltr">+ {formatPrice(packTotal)}</bdi> : <Txt k="product.packaging.free" />}</span>
            )}
          </div>
          <p className="text-[0.95rem] text-[var(--muted-ink)] mb-4"><Txt k="product.packaging.hint" /></p>
          <div role="group" className="grid grid-cols-3 md:grid-cols-4 gap-x-3 gap-y-5">
            {visiblePackaging.map((p) => {
              const on = packIds.includes(p.id);
              const pr = priceOf(p);
              return (
                <button type="button" key={p.id} aria-pressed={on} onClick={() => togglePack(p.id)} className={`pick text-start flex flex-col ${on ? "is-on" : ""}`}>
                  <span className="pick-photo !aspect-square">
                    {p.image && <Image src={p.image} alt="" fill sizes="(min-width: 768px) 140px, 31vw" className="object-cover" />}
                    {on && (
                      <span className="absolute top-1.5 end-1.5 w-7 h-7 rounded-full grid place-items-center bg-[var(--rose-ink)] text-white">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
                      </span>
                    )}
                  </span>
                  <span className="mt-2 text-[0.95rem] leading-tight text-[var(--dark)]">{L(lang, p.name, p.nameAr)}</span>
                  <span className="mt-0.5 flex flex-wrap items-baseline gap-x-1.5 text-[0.9rem] text-[var(--muted-ink)] tabular-nums">
                    {pr.free || pr.price <= 0 ? (
                      <>
                        <span className="text-green-800"><Txt k="product.packaging.free" /></span>
                        {pr.free && p.price > 0 && <s>{formatPrice(p.price)}</s>}
                      </>
                    ) : <span dir="ltr">+ {formatPrice(pr.price)}</span>}
                  </span>
                  {!pr.free && p.freeAbove && p.price > 0 && !on && (
                    <span className="text-[0.85rem] leading-snug text-[var(--muted-ink)]"><Txt k="product.packaging.freeAbove" vars={{ amount: formatPrice(p.freeAbove) }} /></span>
                  )}
                </button>
              );
            })}
          </div>
          {chosen.length > 0 && selectedVariant && packTotal > 0 && (
            <p className="mt-5 flex items-baseline justify-between text-base">
              <span className="text-[var(--dark-muted)]"><Txt k="product.packaging.totalWith" /></span>
              <span className="font-serif text-2xl text-[var(--dark)] tabular-nums">{formatPrice((unitNow + packTotal) * qty)}</span>
            </p>
          )}
        </div>
      )}

      {/* Quantity + button */}
      <div className="flex items-stretch gap-3 pt-5">
        <div className="qty">
          <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label={t("bundle.buy.less")}>−</button>
          <span aria-live="polite">{qty}</span>
          <button type="button" onClick={() => setQty((q) => q + 1)} aria-label={t("bundle.buy.more")}>+</button>
        </div>
        <button ref={mainBtn} type="button" onClick={handleAdd} disabled={!inStock} className={`btn btn-rays flex-1 !px-4 ${added ? "is-added" : ""}`}>
          {label}
        </button>
      </div>

      {inStock && (
        <div className={`buy-bar ${away ? "is-up" : ""}`} inert={!away}>
          <span className="min-w-0">
            <span className="block truncate font-serif text-[1.05rem] leading-tight">{L(lang, product.name, product.nameAr)}</span>
            <span className="block text-[0.95rem] text-[var(--dark-muted)] tabular-nums">{formatPrice((unitNow + packTotal) * qty)}</span>
          </span>
          <button type="button" onClick={handleAdd} className="btn shrink-0 !ps-6 !pe-8">{label}</button>
        </div>
      )}
    </div>
  );
}
