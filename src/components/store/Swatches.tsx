"use client";

import Image from "next/image";
import Rays from "@/components/store/Rays";
import { useVariantSelection } from "@/components/store/VariantSelection";
import { useLang } from "@/components/store/TextsProvider";
import { parseImgs } from "@/lib/product-images";
import { L } from "@/lib/localize";
import { closeUp } from "@/lib/close-up";
import { getColor } from "@/lib/metal-color";

export interface SwatchVariant { id: string; name: string; nameAr?: string | null; images: string; inventory: number }

/** The colours of a product as small round photos, cropped close to the stone. The chosen one wears the rays. */
export default function Swatches({ variants, fallback = "", className = "" }: { variants: SwatchVariant[]; fallback?: string; className?: string }) {
  const lang = useLang();
  const sel = useVariantSelection();
  if (variants.length < 2) return null;
  return (
    <div role="group" className={`flex gap-x-5 gap-y-4 flex-wrap ${className}`}>
      {variants.map((v) => {
        const on = v.id === sel?.variantId;
        const out = v.inventory === 0;
        const img = parseImgs(v.images)[0] || fallback;
        const color = getColor(v.name) || getColor(v.nameAr || "");
        return (
          <button key={v.id} type="button" disabled={out} aria-pressed={on} onClick={() => sel?.setVariantId(v.id)} className={`swatch ${on ? "is-on" : ""}`}>
            <span className="swatch-dot">
              <Rays count={16} full place="center" grow="none" inner={0.7} reach={0.2} />
              <span className="swatch-pic" style={{ backgroundColor: color || "var(--cream-darker)" }}>
                {img && <Image loader={closeUp} src={img} alt="" width={64} height={64} />}
              </span>
              {out && <i className="absolute inset-0 m-auto w-px h-full bg-[var(--dark)] rotate-45" />}
            </span>
            <span className={`text-[0.92rem] leading-tight ${out ? "line-through" : ""}`}>{L(lang, v.name, v.nameAr)}</span>
          </button>
        );
      })}
    </div>
  );
}
