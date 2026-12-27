"use client";

import { useEffect, useRef, useState, ViewTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import { formatPrice } from "@/lib/utils";
import { bestSale, saleLabel } from "@/lib/pricing";
import { L } from "@/lib/localize";
import { closeUp } from "@/lib/close-up";
import { getColor } from "@/lib/metal-color";
import { Txt, useLang, useT } from "@/components/store/TextsProvider";
import { useCartStore } from "@/lib/store/cart";
import type { CardProduct, CardVariant } from "@/lib/product-card";

interface Props {
  product: CardProduct;
  sizes?: string;
  /** the first cards of a page: their photo is asked for straight away */
  first?: boolean;
  /** h3 under a section heading, h2 when the page heading is right above */
  as?: "h2" | "h3";
}

/** Product card: photo, name, price and a "+" whose two strokes open into rays when it is added to the cart. */
export default function ProductCard({ product, sizes = "(min-width: 1280px) 300px, (min-width: 768px) 27vw, 50vw", first = false, as: H = "h3" }: Props) {
  const lang = useLang();
  const t = useT();
  const { images } = product;
  const [firstImage, secondImage] = images;
  const prices = product.variants.map((v) => v.price);
  const minPrice = prices.length ? Math.min(...prices) : 0;
  const maxPrice = prices.length ? Math.max(...prices) : 0;
  const available = product.variants.filter((v) => v.inventory > 0);
  const inStock = available.length > 0;
  const name = L(lang, product.name, product.nameAr);
  const cheapest = bestSale(minPrice, product);
  const sale = cheapest.value;
  const lo = cheapest.price;
  const hi = bestSale(maxPrice, product).price;

  // quick add: one option adds straight away, several options show a small list to pick from
  const addItem = useCartStore((s) => s.addItem);
  const inCart = useCartStore((s) => s.items.reduce((n, i) => (i.productId === product.id ? n + i.quantity : n), 0));
  const [picking, setPicking] = useState(false);
  const [added, setAdded] = useState(false);
  // the tapped photo grows into the product page (only this card is named, as a product can be on a page twice)
  const [leaving, setLeaving] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const timer = useRef(0);
  // the cart lives in the browser: show its number only after the page is up
  const [ready, setReady] = useState(false);
  useEffect(() => { setReady(true); return () => clearTimeout(timer.current); }, []); // eslint-disable-line react-hooks/set-state-in-effect
  const count = ready ? inCart : 0;

  useEffect(() => {
    if (!picking) return;
    const away = (e: MouseEvent | TouchEvent) => { if (box.current && !box.current.contains(e.target as Node)) setPicking(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setPicking(false); };
    document.addEventListener("mousedown", away);
    document.addEventListener("touchstart", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("touchstart", away);
      document.removeEventListener("keydown", esc);
    };
  }, [picking]);

  const addVariant = (v: CardVariant) => {
    addItem({
      productId: product.id,
      variantId: v.id,
      productName: product.name,
      variantName: v.name,
      productNameAr: product.nameAr || undefined,
      variantNameAr: v.nameAr || undefined,
      price: bestSale(v.price, product).price,
      image: v.image || images[0] || "",
      quantity: 1,
    });
    setPicking(false);
    setAdded(true);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setAdded(false), 900);
  };
  // fetch the small photos of the options the moment a finger or the mouse reaches the "+"
  const warm = () => { if (available.length > 1) for (const v of available) new window.Image().src = closeUp({ src: v.image || firstImage || "", width: window.devicePixelRatio > 1 ? 128 : 64 }); };
  const onAdd = () => {
    if (available.length === 1) addVariant(available[0]);
    else if (available.length > 1) setPicking((p) => !p);
  };

  const photo = (
    <div className={`relative aspect-[4/5] overflow-hidden bg-[var(--cream-dark)] ${inStock ? "" : "is-out"}`}>
      {firstImage && <Image src={firstImage} alt="" fill sizes={sizes} className="object-cover" {...(first ? { preload: true, fetchPriority: "high" as const } : {})} />}
      {secondImage && (
        <Image src={secondImage} alt="" fill sizes={sizes} className="object-cover opacity-0 transition-opacity duration-700 [@media(hover:none)]:hidden group-hover:opacity-100" />
      )}
      <span className="shade" />
    </div>
  );

  return (
    <article className="group relative card-press">
      <Link href={`/product/${product.slug}`} className="block after:absolute after:inset-0" aria-label={inStock ? name : `${name}, ${t("card.outOfStock")}`} onClick={() => setLeaving(true)}>
        <ViewTransition name={leaving ? `product-${product.id}` : undefined} share="morph" default="none">{photo}</ViewTransition>
      </Link>
      {sale > 0 && inStock && <span className="sticker" dir="ltr">{saleLabel(sale, cheapest.type).replace(" EGP", "")}</span>}

      <H className="mt-2.5 font-serif text-[1.15rem] leading-[1.15] text-[var(--dark)] line-clamp-2">{name}</H>
      <div className="flex items-center justify-between gap-1 min-h-11">
        <p className="min-w-0 flex flex-wrap items-baseline gap-x-2 text-[0.95rem] leading-tight text-[var(--dark-muted)] tabular-nums">
          <span>{lo === hi ? formatPrice(lo) : `${formatPrice(lo)} – ${formatPrice(hi)}`}</span>
          {sale > 0 && <s className="text-[0.85rem] text-[var(--muted-ink)]">{formatPrice(minPrice)}</s>}
        </p>

        {!inStock && <span className="shrink-0 text-[0.85rem] text-[var(--rose-ink)]"><Txt k="card.outOfStock" /></span>}
        {inStock && (
          <div ref={box} className="shrink-0 -me-1.5">
            <button
              type="button"
              onClick={onAdd}
              onPointerEnter={warm}
              onPointerDown={warm}
              aria-label={`${t("card.addToCart")}: ${name}${count ? ` (${count})` : ""}`}
              aria-expanded={available.length > 1 ? picking : undefined}
              className={`plus z-[1] ${count > 0 ? "has-count" : ""} ${added ? "is-added" : ""}`}
            >
              <svg viewBox="-20 -20 40 40" aria-hidden="true">
                {Array.from({ length: 8 }, (_, i) => (
                  <g key={i} transform={`rotate(${i * 45 + 22.5})`}><line className="burst" x1="12.5" y1="0" x2={i % 2 ? 16.2 : 17.8} y2="0" /></g>
                ))}
                <line className="cross" x1="-8" y1="0" x2="8" y2="0" />
                <line className="cross" x1="0" y1="-8" x2="0" y2="8" />
              </svg>
              {count > 0 && <span className="count">{count}</span>}
            </button>

            {picking && available.length > 1 && (
              <div className="choose">
                <p className="flex items-center justify-between gap-2 font-serif text-[1.12rem] leading-[1.1]">
                  <span className="line-clamp-2">{name}</span>
                  <button type="button" onClick={() => setPicking(false)} aria-label={t("nav.searchClose")} className="w-11 h-11 -me-3 -my-1 shrink-0 grid place-items-center">
                    <svg width="13" height="13" viewBox="0 0 13 13" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" aria-hidden="true"><path d="M1 1l11 11M12 1L1 12" /></svg>
                  </button>
                </p>
                <ul role="menu" aria-label={name}>
                  {available.map((v) => (
                    <li key={v.id} role="none">
                      <button type="button" role="menuitem" onClick={() => addVariant(v)}>
                        <span className="choose-dot" style={{ backgroundColor: getColor(v.name) || undefined }}>{(v.image || firstImage) && <Image loader={closeUp} src={v.image || firstImage} alt="" width={64} height={64} loading="eager" />}</span>
                        <span className="leading-tight">{L(lang, v.name, v.nameAr)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
