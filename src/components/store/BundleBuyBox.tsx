"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import Rays from "@/components/store/Rays";
import { useCartStore } from "@/lib/store/cart";
import { formatPrice } from "@/lib/utils";
import { bundlePrice } from "@/lib/bundles";
import { L } from "@/lib/localize";
import { useT, useLang, Txt } from "@/components/store/TextsProvider";

export interface BuyItem {
  id: string;
  productName: string;
  productNameAr?: string | null;
  slug: string;
  image: string;
  fixedVariantId: string | null;
  variants: { id: string; name: string; nameAr?: string | null; price: number; inventory: number }[];
}

export default function BundleBuyBox({
  bundle,
}: { bundle: { id: string; name: string; nameAr?: string | null; image: string; priceType: string; priceValue: number; mode?: string; pickMin?: number; pickMax?: number; items: BuyItem[] } }) {
  const t = useT();
  const lang = useLang();
  const addItem = useCartStore((s) => s.addItem);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);

  // default each choice to the first option that is in stock
  const [choice, setChoice] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      bundle.items.map((it) => [it.id, it.fixedVariantId || it.variants.find((v) => v.inventory > 0)?.id || it.variants[0]?.id || ""])
    )
  );

  // build-your-own bundle: the customer ticks up to pickMax of the listed products
  const isPick = bundle.mode === "PICK";
  const pickMax = bundle.pickMax || 0;
  const pickMin = Math.max(1, bundle.pickMin || 1);
  const [chosen, setChosen] = useState<string[]>([]);
  const inStock = (it: BuyItem) => it.variants.some((v) => v.inventory > 0 && (!it.fixedVariantId || v.id === it.fixedVariantId));
  const toggle = (id: string) =>
    setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : c.length >= pickMax ? c : [...c, id]));

  const picked = (isPick ? bundle.items.filter((it) => chosen.includes(it.id)) : bundle.items).map((it) => ({ it, v: it.variants.find((x) => x.id === choice[it.id]) }));
  const listTotal = picked.reduce((s, p) => s + (p.v?.price ?? 0), 0);
  const price = isPick && picked.length === 0 ? bundle.priceValue : bundlePrice(bundle.priceType, bundle.priceValue, listTotal);
  const tooFew = isPick && picked.length < pickMin;
  const unavailable = picked.some((p) => !p.v || p.v.inventory <= 0);
  // same variant used twice in a bundle needs enough stock for both
  const need = new Map<string, number>();
  picked.forEach((p) => p.v && need.set(p.v.id, (need.get(p.v.id) || 0) + qty));
  const notEnough = picked.some((p) => p.v && (need.get(p.v.id) || 0) > p.v.inventory);

  const add = () => {
    if (unavailable || notEnough || tooFew) return;
    const selections: Record<string, string> = {};
    if (isPick) picked.forEach((p) => { selections[p.it.id] = choice[p.it.id]; });
    else bundle.items.forEach((it) => { if (!it.fixedVariantId) selections[it.id] = choice[it.id]; });
    const key = Object.entries(selections).sort().map(([k, v]) => `${k}:${v}`).join(",");
    addItem({
      productId: "bundle",
      variantId: `${bundle.id}|${key}`,
      productName: bundle.name,
      productNameAr: bundle.nameAr || undefined,
      variantName: picked.map((p) => `${p.it.productName}${p.v?.name && p.it.variants.length > 1 ? ` (${p.v.name})` : ""}`).join(" + "),
      variantNameAr: picked.map((p) => `${L("ar", p.it.productName, p.it.productNameAr)}${p.v?.name && p.it.variants.length > 1 ? ` (${L("ar", p.v.name, p.v.nameAr)})` : ""}`).join(" + "),
      price,
      image: bundle.image,
      quantity: qty,
      bundleId: bundle.id,
      selections,
    });
    setAdded(true);
    setTimeout(() => setAdded(false), 2500);
  };

  // phone: a bar with the count, the price and the button, while the real button is off the screen
  const main = useRef<HTMLButtonElement>(null);
  const [away, setAway] = useState(false);
  useEffect(() => {
    if (!main.current) return;
    const io = new IntersectionObserver(([e]) => setAway(!e.isIntersecting));
    io.observe(main.current);
    return () => io.disconnect();
  }, []);

  const blocked = unavailable || notEnough || tooFew;
  const pickText = tooFew ? <Txt k="bundle.pick.needMin" vars={{ min: pickMin }} /> : unavailable ? <Txt k="bundle.buy.itemOutOfStock" /> : notEnough ? <Txt k="bundle.buy.notEnough" /> : null;

  return (
    <div className="mt-8">
      {/* one ray lights up for every piece you choose */}
      {isPick && (
        <div className="pick-head">
          <p className="font-serif text-[1.7rem] leading-tight text-[var(--dark)] max-w-[15ch]"><Txt k="bundle.pick.heading" vars={{ max: pickMax }} /></p>
          <p className="pick-sun" aria-live="polite">
            <Rays key={pickMax} count={pickMax} lit={chosen.length} full place="center" grow="none" inner={0.62} reach={0.42} />
            <span className="tabular-nums" dir="ltr" aria-hidden="true">{chosen.length}/{pickMax}</span>
            <span className="sr-only"><Txt k="bundle.pick.counter" vars={{ n: chosen.length, max: pickMax }} /></span>
          </p>
        </div>
      )}
      <ul className={isPick ? "grid grid-cols-2 sm:grid-cols-3 gap-x-3 gap-y-5" : "divide-y divide-[var(--cream-darker)]"}>
        {bundle.items.map((it) => {
          const v = it.variants.find((x) => x.id === choice[it.id]);
          const on = !isPick || chosen.includes(it.id);
          const canPick = isPick && inStock(it) && (on || chosen.length < pickMax);
          const itemName = L(lang, it.productName, it.productNameAr);
          const options = it.fixedVariantId || it.variants.length <= 1 ? (
            v && v.name ? <p className="text-[0.92rem] text-[var(--muted-ink)] mt-0.5">{L(lang, v.name, v.nameAr)}</p> : null
          ) : isPick ? (
            <span className="choice">
              <select value={choice[it.id]} aria-label={itemName} onChange={(e) => setChoice((c) => ({ ...c, [it.id]: e.target.value }))}>
                {it.variants.map((x) => <option key={x.id} value={x.id} disabled={x.inventory <= 0}>{L(lang, x.name, x.nameAr)}</option>)}
              </select>
              <svg width="10" height="6" viewBox="0 0 10 6" fill="none" aria-hidden="true"><path d="M1 1l4 4 4-4" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" /></svg>
            </span>
          ) : (
            <div className="flex flex-wrap gap-1.5 mt-2">
              {it.variants.map((x) => (
                <button
                  key={x.id} type="button" disabled={x.inventory <= 0} aria-pressed={x.id === choice[it.id]}
                  onClick={() => setChoice((c) => ({ ...c, [it.id]: x.id }))}
                  className={`option ${x.id === choice[it.id] ? "is-on" : ""}`}
                >
                  {L(lang, x.name, x.nameAr)}
                </button>
              ))}
            </div>
          );
          if (isPick) return (
            <li key={it.id} className={`pick ${on ? "is-on" : ""}`}>
              <button type="button" onClick={() => toggle(it.id)} disabled={!canPick} aria-pressed={on} aria-label={itemName} className="pick-btn">
                <span className="pick-photo">{it.image && <Image src={it.image} alt="" fill sizes="(min-width: 768px) 190px, 46vw" className="object-cover" />}</span>
                <span className="pick-label">{!inStock(it) ? <Txt k="bundle.buy.outOfStock" /> : on ? <Txt k="bundle.pick.selected" /> : <Txt k="bundle.pick.select" />}</span>
              </button>
              <Link href={`/product/${it.slug}`} className="mt-2 block font-serif text-[1.05rem] leading-tight text-[var(--dark)] hover:underline underline-offset-4">{itemName}</Link>
              {on && options}
            </li>
          );
          return (
            <li key={it.id} className="flex gap-4 py-4 first:pt-0">
              <Link href={`/product/${it.slug}`} className="relative w-20 h-24 shrink-0 bg-[var(--cream-dark)] overflow-hidden" tabIndex={-1} aria-hidden="true">
                {it.image && <Image src={it.image} alt="" fill sizes="80px" className="object-cover" />}
              </Link>
              <div className="flex-1 min-w-0">
                <Link href={`/product/${it.slug}`} className="font-serif text-[1.2rem] leading-tight text-[var(--dark)] hover:underline underline-offset-4">{itemName}</Link>
                {options}
              </div>
              <span className="text-[0.95rem] text-[var(--dark-muted)] tabular-nums shrink-0">{v ? formatPrice(v.price) : ""}</span>
            </li>
          );
        })}
      </ul>

      <p className="mt-8 flex items-baseline flex-wrap gap-x-3 font-serif text-[2.1rem] leading-none text-[var(--dark)] tabular-nums">
        <span>{formatPrice(price)}</span>
        {!isPick && listTotal > price && (
          <>
            <s className="text-xl text-[var(--muted-ink)]">{formatPrice(listTotal)}</s>
            <span className="font-sans text-[0.95rem] font-medium text-[var(--oxblood)]"><Txt k="bundle.buy.save" vars={{ amount: formatPrice(listTotal - price) }} /></span>
          </>
        )}
        {isPick && <span className="font-sans text-[0.95rem] text-[var(--muted-ink)]"><Txt k="bundle.pick.onePrice" /></span>}
      </p>
      {pickText && <p className="mt-3 text-[0.95rem] text-[var(--rose-ink)]">{pickText}</p>}

      <div className="mt-8 flex items-stretch gap-3">
        <div className="qty">
          <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label={t("bundle.buy.less")}>−</button>
          <span aria-live="polite">{qty}</span>
          <button type="button" onClick={() => setQty((q) => q + 1)} aria-label={t("bundle.buy.more")}>+</button>
        </div>
        <button ref={main} type="button" onClick={add} disabled={blocked} className={`btn btn-rays flex-1 !px-4 ${added ? "is-added" : ""}`}>
          {added ? <Txt k="bundle.buy.added" /> : unavailable ? <Txt k="bundle.buy.outOfStock" /> : <Txt k="bundle.buy.add" />}
        </button>
      </div>
      {added && <Link href="/cart" className="ray-link mt-3"><Txt k="bundle.buy.viewCart" /></Link>}
      <div className={`buy-bar ${away ? "is-up" : ""}`} inert={!away}>
        <span className="min-w-0 flex items-center gap-2.5">
          {isPick && (
            <span className="pick-sun pick-sun-sm" aria-hidden="true">
              <Rays key={pickMax} count={pickMax} lit={chosen.length} full place="center" grow="none" inner={0.66} reach={0.4} />
              <span className="tabular-nums" dir="ltr">{chosen.length}/{pickMax}</span>
            </span>
          )}
          <span className="font-serif text-[1.15rem] tabular-nums whitespace-nowrap">{formatPrice(price * qty)}</span>
        </span>
        <button type="button" onClick={add} disabled={blocked} className="btn shrink-0 !ps-5 !pe-7">
          {added ? <Txt k="buy.added" /> : <Txt k="buy.addToCart" />}
        </button>
      </div>
    </div>
  );
}
