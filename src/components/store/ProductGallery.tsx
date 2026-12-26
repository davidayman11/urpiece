"use client";

import { useRef, useState, ViewTransition } from "react";
import Swatches, { type SwatchVariant } from "@/components/store/Swatches";
import Image from "next/image";
import { useVariantSelection } from "@/components/store/VariantSelection";
import { galleryImages } from "@/lib/product-images";
import { useLang, useT } from "@/components/store/TextsProvider";

interface Props {
  productId: string;
  images: string[];
  variantImages?: Record<string, string[]>;
  name: string;
  variants?: SwatchVariant[];
}

export default function ProductGallery({ productId, images: general, variantImages = {}, name, variants = [] }: Props) {
  const lang = useLang();
  const t = useT();
  const sel = useVariantSelection();
  const variantId = sel?.variantId ?? "";

  const images = galleryImages(general, variantImages[variantId] || []);
  const [pos, setPos] = useState({ v: variantId, i: 0 });
  const current = pos.v === variantId ? Math.min(pos.i, Math.max(0, images.length - 1)) : 0;
  const setCurrent = (next: number | ((p: number) => number)) =>
    setPos({ v: variantId, i: typeof next === "function" ? next(current) : next });

  // the photo on show, and the one that opens over it like a hand fan once it has loaded
  const wanted = images[current] || "";
  const [shown, setShown] = useState(wanted);
  const [open, setOpen] = useState("");
  const base = shown || wanted;
  const touch = useRef<{ x: number; y: number } | null>(null);
  const step = (d: 1 | -1) => setCurrent((p) => (p + d + images.length) % images.length);
  const onTouchEnd = (e: React.TouchEvent) => {
    const from = touch.current, to = e.changedTouches[0];
    touch.current = null;
    if (!from || images.length < 2) return;
    const dx = to.clientX - from.x;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(to.clientY - from.y) * 1.4) step((dx < 0) !== (lang === "ar") ? 1 : -1);
  };
  const SIZES = "(min-width: 1280px) 600px, (min-width: 768px) 50vw, 100vw";

  if (images.length === 0) {
    return (
      <div className="aspect-[4/5] bg-[#EDE6D4] flex items-center justify-center rounded-sm">
        <svg width="80" height="80" viewBox="0 0 80 80" fill="none" className="text-[#C4B07A]">
          <circle cx="40" cy="40" r="22" stroke="currentColor" strokeWidth="1.5"/>
          <circle cx="40" cy="40" r="4" fill="currentColor"/>
          {Array.from({ length: 8 }, (_, i) => {
            const a = (i * 45 * Math.PI) / 180;
            return (
              <line key={i}
                x1={40 + Math.cos(a) * 26} y1={40 + Math.sin(a) * 26}
                x2={40 + Math.cos(a) * 34} y2={40 + Math.sin(a) * 34}
                stroke="currentColor" strokeWidth="1.5"/>
            );
          })}
        </svg>
      </div>
    );
  }

  return (
    <div>
      <ViewTransition name={`product-${productId}`} share="morph" default="none">
        <div
          className="photo-main relative overflow-hidden bg-[var(--cream-dark)] touch-pan-y"
          onTouchStart={(e) => { touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; }}
          onTouchEnd={onTouchEnd}
        >
          <Image src={base} alt={`${name} ${current + 1}`} fill sizes={SIZES} className="object-cover" preload fetchPriority="high" />
          {wanted !== base && (
            <Image
              key={wanted} src={wanted} alt="" fill sizes={SIZES} loading="eager"
              className={`object-cover ${open === wanted ? "fan" : "opacity-0"}`}
              onLoad={() => setOpen(wanted)}
              onAnimationEnd={() => { setShown(wanted); setOpen(""); }}
            />
          )}
        </div>
      </ViewTransition>

      {images.length > 1 && (
        <div className="mt-1 px-3 md:px-0 flex items-center justify-between text-[var(--dark)]">
          <button type="button" onClick={() => step(-1)} className="w-11 h-11 -ms-2 grid place-items-center" aria-label={t("reviews.prev")}>
            <svg className="flip-rtl" width="18" height="10" viewBox="0 0 18 10" fill="none" aria-hidden="true"><path d="M17 5H1M5 1L1 5l4 4" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
          <span className="flex items-end gap-2 h-4" aria-hidden="true">
            {images.map((src, i) => <i key={src} className={`w-[1.5px] transition-[height,background-color] duration-500 ${i === current ? "h-4 bg-[var(--gold-ink)]" : "h-2 bg-[var(--gold)]"}`} />)}
          </span>
          <button type="button" onClick={() => step(1)} className="w-11 h-11 -me-2 grid place-items-center" aria-label={t("reviews.next")}>
            <svg className="flip-rtl" width="18" height="10" viewBox="0 0 18 10" fill="none" aria-hidden="true"><path d="M1 5h16M13 1l4 4-4 4" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
        </div>
      )}

      {/* on a phone the colours sit right under the photo; on a computer they are beside it, under the price */}
      <Swatches variants={variants} fallback={general[0]} className="mt-5 px-[1.35rem] md:hidden" />
    </div>
  );
}
