"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import Rays from "@/components/store/Rays";
import { Txt, useLang, useT } from "@/components/store/TextsProvider";
import { itemNames } from "@/lib/localize";
import { formatPrice } from "@/lib/utils";
import type { GiftOffer, GiftOption } from "@/lib/gift-options";

/** "Pink swan necklace (Gold)" */
export const giftLabel = (g: GiftOption, lang: "en" | "ar") => {
  const n = itemNames(g, lang);
  return n.variant && g.variantName !== "Default" ? `${n.product} (${n.variant})` : n.product;
};

/** Below the amount: how far the cart is from the gift. done = 0 to 1 */
export function GiftProgress({ title, done, children }: { title: string; done: number; children: React.ReactNode }) {
  return (
    <div className="gift-box">
      <p className="text-[0.95rem] text-[var(--rose-ink)]">{title}</p>
      <p className="mt-0.5 font-serif text-[1.45rem] md:text-[1.7rem] leading-tight text-[var(--dark)]" aria-live="polite">{children}</p>
      <div className="gift-bar" role="progressbar" aria-label={title} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(done * 100)}>
        <span style={{ width: `${Math.round(done * 1000) / 10}%` }} />
      </div>
    </div>
  );
}

/** A long list starts with this many gifts and a "Show all" button (two rows on a computer) */
const FIRST = 8;

/** Amount reached: the gifts to choose from. compact = one row that scrolls sideways (checkout) */
export function GiftPicker({ offer, picked, onChange, compact }: { offer: GiftOffer; picked: string[]; onChange: (ids: string[]) => void; compact?: boolean }) {
  const lang = useLang();
  const t = useT();
  const full = picked.length >= offer.limit;
  const many = offer.limit > 1;
  const top = useRef<HTMLDivElement>(null);
  const [all, setAll] = useState(false);
  const long = offer.options.length > FIRST;
  // a picked gift always stays in sight
  const shown = all || !long ? offer.options : offer.options.filter((o, i) => i < FIRST || picked.includes(o.variantId));
  return (
    <div ref={top} className={`gift-pick ${compact ? "is-compact" : ""} ${all && long ? "is-all" : ""}`}>
      {!compact && (
        <div className="gift-banner">
          <span className="gift-sun"><Rays count={16} full place="center" grow="load" inner={0.55} reach={0.45} /><GiftIcon /></span>
          <div className="min-w-0">
            <p className="text-[0.95rem] opacity-85">{offer.name}</p>
            <p className="font-serif text-[1.45rem] md:text-[1.75rem] leading-[1.15]"><Txt k={many ? "cart.gift.unlockedMany" : "cart.gift.unlockedOne"} vars={{ n: offer.limit }} /></p>
          </div>
        </div>
      )}
      <ul className="gift-row">
        {shown.map((o) => {
          const n = itemNames(o, lang);
          const on = picked.includes(o.variantId);
          return (
            <li key={o.variantId} className={`pick ${on ? "is-on" : ""}`}>
              <button
                type="button" className="pick-btn" aria-pressed={on} disabled={full && !on}
                aria-label={`${t(on ? "cart.gift.selected" : "cart.gift.select")}: ${giftLabel(o, lang)}`}
                onClick={() => onChange(on ? picked.filter((id) => id !== o.variantId) : [...picked, o.variantId])}
              >
                <span className="pick-photo">
                  {o.image && <Image src={o.image} alt="" fill sizes="(min-width: 768px) 170px, 140px" className="object-cover" />}
                  <span className="gift-free"><Txt k="cart.gift.free" /></span>
                </span>
                <span className="mt-2 block text-start font-serif text-[1.05rem] leading-tight text-[var(--dark)]">{n.product}</span>
                {n.variant && o.variantName !== "Default" && <span className="block text-start text-[0.9rem] text-[var(--muted-ink)]">{n.variant}</span>}
                <s className="block text-start text-[0.95rem] text-[var(--muted-ink)] tabular-nums">{formatPrice(o.price)}</s>
                <span className="pick-label"><Txt k={on ? "cart.gift.selected" : "cart.gift.select"} /></span>
              </button>
            </li>
          );
        })}
      </ul>
      {long && (
        <button
          type="button" aria-expanded={all} className="min-h-11 text-[0.95rem] text-[var(--dark)] underline underline-offset-4 hover:text-[var(--oxblood)] transition-colors"
          onClick={() => { setAll(!all); if (all) top.current?.scrollIntoView({ block: "start" }); }}
        >
          <Txt k={all ? "cart.gift.showFewer" : "cart.gift.showAll"} vars={{ n: offer.options.length }} />
        </button>
      )}
      {(many || full) && (
        <p className="mt-3 text-[0.95rem] text-[var(--dark-muted)]" aria-live="polite">
          {many && <Txt k="cart.gift.count" vars={{ n: picked.length, max: offer.limit }} />}{many && full && " · "}{full && <Txt k="cart.gift.swap" />}
        </p>
      )}
    </div>
  );
}

export const GiftIcon = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" className="inline-block align-[-0.15em] me-1" aria-hidden="true">
    <path d="M4 11h16v9H4zM3 7.5h18V11H3zM12 7.5V20M12 7.5C10 4 6.5 4 6.5 5.8S9.5 7.5 12 7.5zM12 7.5c2-3.5 5.5-3.5 5.5-1.7S14.500 7.5 12 7.5z" />
  </svg>
);
