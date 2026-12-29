"use client";

import { useEffect, useState } from "react";
import { useCartStore, toQuoteItems, piecesIn, ownPiecesIn, freeRowOf } from "@/lib/store/cart";
import type { Quote } from "@/lib/pricing-engine";
import { floorDiscount } from "@/lib/pricing";
import { formatPrice } from "@/lib/utils";
import { givenGifts } from "@/lib/gift-options";
import { GiftPicker, GiftProgress, giftLabel } from "@/components/store/GiftOffer";
import Rays from "@/components/store/Rays";
import Image from "next/image";
import Link from "next/link";
import { itemNames, L } from "@/lib/localize";
import { Txt, useLang, useT } from "@/components/store/TextsProvider";

export default function CartPage() {
  const { items, gifts, setGifts, removeItem, updateQty, setPrices, clearCart, total, packagingTotal } = useCartStore();
  const t = useT();
  const lang = useLang();
  const [freeMin, setFreeMin] = useState(0);
  const [hints, setHints] = useState<{ id: string; minItems: number; minAmount: number; type: string; value: number; name?: string; nameAr?: string | null; giftLimit?: number; giftCount?: number; giftName?: string | null; giftNameAr?: string | null }[]>([]);
  const [matchOffers, setMatchOffers] = useState(true); // do the store's offers count for Spin Your Glow matches?
  useEffect(() => {
    fetch("/api/settings/payment")
      .then((r) => r.json())
      .then((d) => setFreeMin(d.freeShippingMin || 0))
      .catch(() => {});
    fetch("/api/settings/discount-hints")
      .then((r) => r.json())
      .then((d) => { setHints(Array.isArray(d.rules) ? d.rules : []); setMatchOffers(d.matches !== false); })
      .catch(() => {});
  }, []);

  // the server knows today's prices, which piece is free with "cheapest item free", and which gifts can be picked
  const [offer, setOffer] = useState<Pick<Quote, "freeItem" | "gift" | "ruleDiscount" | "ruleName"> | null>(null);
  const [checked, setChecked] = useState<typeof items | null>(null); // the cart that answer was for
  const freeItem = offer?.freeItem ?? null;
  useEffect(() => {
    if (items.length === 0) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    // a check that failed (no connection for a moment) is tried again twice, or an earned gift would not show
    const check = (wait: number, retries: number) => { timer = setTimeout(() => {
      fetch("/api/checkout/quote", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ items: toQuoteItems(items) }) })
        .then((r) => { if (r.status >= 500) throw new Error("quote"); return r.ok ? r.json() : null; })
        .then((q: Quote | null) => {
          if (cancelled) return;
          setOffer(q);
          setChecked(items);
          // gifts leave the cart by themselves when it no longer qualifies, or when they sell out
          const { gifts: had } = useCartStore.getState();
          const keep = q?.gift ? givenGifts({ ...q.gift, auto: false }, had).map((g) => g.variantId) : [];
          if (q && keep.length !== had.length) setGifts(keep);
          if (q) setPrices({ ...Object.fromEntries(q.lines.filter((l) => !l.bundleName && !l.gift).map((l) => [l.variantId, l.shopPrice])), ...q.bundles }, q.matches);
        })
        .catch(() => {
          if (cancelled) return;
          if (retries > 0) return check(2000, retries - 1);
          setOffer(null);
          setChecked(items);
        });
    }, wait); };
    check(200, 2);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [items, setPrices, setGifts]);

  // the cart is kept in this browser, so it is only known once the page is running
  const [ready, setReady] = useState(false);
  useEffect(() => { setReady(true); }, []); // eslint-disable-line react-hooks/set-state-in-effect
  if (!ready) return <div className="min-h-[80svh]" />;

  if (items.length === 0) {
    return (
      <div data-font-area="cart" className="min-h-[80svh] flex items-center">
        <div className="page-head w-full !pt-[calc(60px+7rem)]">
          <h1 className="font-serif page-title page-title-long"><span className="relative"><Txt k="cart.empty.title" /><Rays grow="load" lit={0} last={-30} inner={1.02} reach={0.8} /></span></h1>
          <p className="mt-6 text-base md:text-lg text-[var(--dark-muted)] max-w-[40ch]"><Txt k="cart.empty.subtitle" /></p>
          <Link href="/shop" className="btn btn-rays mt-9"><Txt k="cart.empty.shopNow" /></Link>
        </div>
      </div>
    );
  }

  const cartTotal = total();
  // "buy N products, get X% off": tell the customer how close they are
  const forOffers = items.filter((i) => matchOffers || !i.glow);
  const offersTotal = forOffers.reduce((n, i) => n + i.price * i.quantity, 0);
  const itemCount = forOffers.reduce((n, i) => n + piecesIn(i), 0);
  const off = (r: { type: string; value: number }) => (r.type === "FIXED" ? formatPrice(r.value) : `${r.value}%`);
  // percent / EGP discounts that need N products keep the original message; the rest (free gift, shipping discount,
  // amount-only discounts) get a "spend X more" message below
  const plain = hints.filter((r) => (r.type === "PERCENT" || r.type === "FIXED") && r.minItems > 0);
  const goals = hints.filter((r) => !((r.type === "PERCENT" || r.type === "FIXED") && r.minItems > 0));
  // bundles have their own price: they don't count for "cheapest item free"
  const ownCount = forOffers.reduce((n, i) => n + ownPiecesIn(i), 0);
  const missing = (r: { type: string; minItems: number }) => r.minItems - (r.type === "CHEAPEST" ? ownCount : itemCount);
  const need = (r: { type: string; minAmount: number; minItems: number }) => {
    const parts: string[] = [];
    if (offersTotal < r.minAmount) parts.push(formatPrice(r.minAmount - offersTotal));
    if (missing(r) > 0) parts.push(`${missing(r)} ${t(missing(r) === 1 ? "cart.summary.productWord" : "cart.summary.productsWord")}`);
    return parts.join(" + ");
  };
  const reached = (r: { type: string; minAmount: number; minItems: number }) => itemCount > 0 && offersTotal >= r.minAmount && missing(r) <= 0;
  // the piece that is free right now (only while the cart still qualifies)
  const freeRow = freeItem && goals.some((r) => r.type === "CHEAPEST" && reached(r)) ? freeRowOf(items, freeItem) : undefined;
  const freeAmount = freeRow && freeItem ? freeItem.amount : 0;
  // the discount on the whole order, as checkout will take it off. While a changed cart is being checked, the same rule is worked out here
  const orderRules = freeRow ? [] : hints.filter((r) => (r.type === "PERCENT" || r.type === "FIXED") && reached(r));
  const guess = () => Math.max(...orderRules.map((r) => floorDiscount(cartTotal, Math.min(offersTotal, r.type === "FIXED" ? r.value : (offersTotal * r.value) / 100))));
  const orderOff = orderRules.length === 0 || !offer?.ruleDiscount ? 0 : checked === items ? Math.min(cartTotal, offer.ruleDiscount) : guess();
  const payTotal = cartTotal - freeAmount - orderOff;
  const pieceName = (i: (typeof items)[number], id?: string) => { const p = i.glow?.pieces.find((x) => x.variantId === id); return p ? L(lang, p.name, p.nameAr) : ""; };
  // the free gift offer this cart reached (only while it still qualifies), and the gifts the customer gets from it
  const giftGoal = goals.find((r) => r.type === "GIFT" && r.id === offer?.gift?.ruleId && reached(r));
  const giftOffer = giftGoal ? offer?.gift ?? null : null;
  const given = giftOffer ? givenGifts(giftOffer, gifts) : [];
  // not there yet: the closest gift offer has its own progress bar under the items
  // (just reached: the bar stays, full, until the gifts are there)
  const arriving = checked !== items ? goals.find((r) => r.type === "GIFT" && reached(r) && (r.giftCount ?? 1) > (r.giftLimit ?? 1)) : undefined;
  const barGoal = giftOffer ? undefined : arriving ?? goals.filter((r) => r.type === "GIFT" && !reached(r)).sort((a, b) => a.minAmount - b.minAmount)[0];
  const barDone = barGoal ? Math.min(barGoal.minAmount > 0 ? offersTotal / barGoal.minAmount : 1, barGoal.minItems > 0 ? itemCount / barGoal.minItems : 1, 1) : 0;
  const goalMsg = (r: (typeof hints)[number], done: boolean) => {
    const n = r.giftLimit ?? 1;
    const oneGift = (r.giftCount ?? 1) === 1;
    const giftName = done ? given.map((g) => itemNames(g, lang).product).join(lang === "ar" ? "، " : ", ") : (lang === "ar" ? r.giftNameAr : null) || r.giftName || "";
    const off = r.type === "SHIP_FIXED" || r.type === "FIXED" ? formatPrice(r.value) : `${r.value}%`;
    if (r.type === "CHEAPEST") {
      return done ? <Txt k="cart.summary.cheapestUnlocked" vars={{ product: freeRow?.glow ? pieceName(freeRow, freeItem?.variantId) : freeRow ? itemNames(freeRow, lang).product : "" }} />
        : <Txt k="cart.summary.addMoreForCheapest" vars={{ need: need(r) }} />;
    }
    const key = r.type === "GIFT" ? (done ? "cart.summary.giftUnlocked" : oneGift ? "cart.summary.addMoreForGift" : n > 1 ? "cart.gift.addMoreMany" : "cart.gift.addMoreOne")
      : r.type === "SHIP_PERCENT" || r.type === "SHIP_FIXED" ? (done ? "cart.summary.shipDiscountUnlocked" : "cart.summary.addMoreForShipDiscount")
      : done ? "cart.summary.discountUnlocked" : "cart.summary.addMoreForAmountDiscount";
    return <Txt k={key} vars={{ need: need(r), product: giftName, discount: off, n }} />;
  };
  const nextGoal = goals.filter((r) => !reached(r) && r !== barGoal).sort((a, b) => a.minAmount - b.minAmount)[0];
  // the free piece replaces the other order offers (the customer gets whichever is worth more), except the ones on shipping
  const doneGoals = goals.filter((r) => reached(r) && (r.type === "CHEAPEST" ? !!freeRow : r.type === "GIFT" ? r === giftGoal && !!giftOffer?.auto : !freeRow || r.type.startsWith("SHIP_")));
  const unlocked = plain.filter((r) => itemCount >= r.minItems && offersTotal >= r.minAmount).sort((a, b) => (b.type === "FIXED" ? b.value : (offersTotal * b.value) / 100) - (a.type === "FIXED" ? a.value : (offersTotal * a.value) / 100))[0];
  const nextHint = plain.find((r) => itemCount < r.minItems);
  const showUnlocked = !!unlocked && !freeRow;
  const packTotal = packagingTotal();

  // twelve rays round the total: each one is a twelfth of the way to free shipping
  const free = freeMin > 0 && payTotal >= freeMin;
  const lit = freeMin > 0 ? Math.min(12, Math.floor((payTotal / freeMin) * 12)) : Math.min(12, items.reduce((n, i) => n + piecesIn(i), 0));

  return (
    <div data-font-area="cart" className="min-h-screen pt-[60px] pb-20 md:pb-28">
      <div className="max-w-7xl mx-auto px-[1.35rem] pt-10 md:pt-16">
        <div className="flex items-end justify-between gap-4 mb-8 md:mb-12">
          <h1 className="font-serif text-[3.2rem] md:text-[5.2rem] font-light leading-[0.95] tracking-[-0.02em] text-[var(--dark)]"><Txt k="cart.title" /></h1>
          <button type="button" onClick={() => { if (window.confirm(t("cart.clearConfirm"))) clearCart(); }} className="min-h-11 text-[0.95rem] text-[var(--muted-ink)] hover:text-[var(--oxblood)] underline underline-offset-4 transition-colors">
            <Txt k="cart.clear" />
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[1.35fr_1fr] gap-12 lg:gap-20 items-start">
          <div className="min-w-0">
          <ul className="space-y-7">
            {items.map((item) => {
              const n = itemNames(item, lang);
              return (
                <li key={item.id} className="flex gap-4 md:gap-6">
                  <div className="relative w-[5.8rem] md:w-32 aspect-[4/5] shrink-0 bg-[var(--cream-dark)] overflow-hidden">
                    {item.glow && item.glow.pieces.length > 1 ? (
                      <span className={`glow-pics is-${item.glow.pieces.length}`}>
                        {item.glow.pieces.map((p) => <span key={p.variantId}>{p.image && <Image src={p.image} alt={L(lang, p.name, p.nameAr)} fill sizes="128px" className="object-cover" />}</span>)}
                      </span>
                    ) : item.image && <Image src={item.image} alt={n.product} fill sizes="128px" className="object-cover" />}
                  </div>
                  <div className="flex-1 min-w-0 flex flex-col">
                    <div className="flex justify-between gap-3">
                      <h2 className="font-serif text-[1.3rem] md:text-[1.6rem] leading-[1.1] text-[var(--dark)]">{n.product}</h2>
                      <p className="text-base text-[var(--dark)] tabular-nums shrink-0">{formatPrice((item.price + (item.packagingPrice || 0)) * item.quantity)}</p>
                    </div>
                    <p className="mt-1 text-[0.95rem] leading-snug text-[var(--muted-ink)]">
                      {item.bundleId && <span className="text-[var(--rose-ink)]"><Txt k="cart.item.bundle" />{n.variant ? " · " : ""}</span>}
                      {item.glow && <span className="text-[var(--rose-ink)]"><Txt k="glow.cart.tag" />{item.glow.percent ? <>{" · "}<Txt k="glow.self.badge" vars={{ percent: item.glow.percent }} /></> : null}{n.variant ? " · " : ""}</span>}
                      {n.variant}
                    </p>
                    {item.quantity > 1 && <p className="text-[0.95rem] text-[var(--muted-ink)] tabular-nums">{formatPrice(item.price)}</p>}
                    {item.id === freeRow?.id && <p className="text-[0.95rem] text-green-800"><Txt k={piecesIn(item) > 1 ? "cart.item.freeOne" : "cart.item.free"} /></p>}
                    {item.packagingName && (
                      <p className="text-[0.95rem] text-[var(--muted-ink)]">
                        <Txt k="cart.summary.packaging" />: {lang === "ar" && item.packagingNameAr ? item.packagingNameAr : item.packagingName}
                        {(item.packagingPrice || 0) > 0 && ` (+${formatPrice(item.packagingPrice || 0)})`}
                      </p>
                    )}
                    <div className="mt-auto pt-3 flex items-center gap-3 md:gap-5">
                      <div className="qty qty-sm">
                        <button type="button" onClick={() => updateQty(item.id, item.quantity - 1)} aria-label={t("bundle.buy.less")}>−</button>
                        <span>{item.quantity}</span>
                        <button type="button" onClick={() => updateQty(item.id, item.quantity + 1)} aria-label={t("bundle.buy.more")}>+</button>
                      </div>
                      <button type="button" onClick={() => removeItem(item.id)} className="min-h-11 text-[0.95rem] text-[var(--muted-ink)] hover:text-[var(--oxblood)] transition-colors"><Txt k="cart.item.remove" /></button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
          {hints.length > 0 && forOffers.length < items.length && <p className="mt-6 text-[0.95rem] text-[var(--muted-ink)]"><Txt k="glow.cart.apart" /></p>}
          {barGoal && <GiftProgress title={L(lang, barGoal.name ?? "", barGoal.nameAr)} done={barDone}>{barGoal === arriving ? <Txt k={(barGoal.giftLimit ?? 1) > 1 ? "cart.gift.unlockedMany" : "cart.gift.unlockedOne"} vars={{ n: barGoal.giftLimit ?? 1 }} /> : goalMsg(barGoal, false)}</GiftProgress>}
          {giftOffer && !giftOffer.auto && <GiftPicker offer={giftOffer} picked={given.map((g) => g.variantId)} onChange={setGifts} />}
          </div>

          <section className="lg:sticky lg:top-[calc(60px+var(--announce-h,0px)+1.5rem)]" aria-label={t("cart.summary.title")}>
            <div className={`cart-sun ${free ? "is-full" : ""}`}>
              <Rays count={12} lit={lit} full place="center" grow="load" inner={0.72} reach={0.3} />
              <div>
                <p className="eyebrow"><Txt k="cart.summary.total" /></p>
                <p className="cart-total font-serif tabular-nums">{formatPrice(payTotal + packTotal)}</p>
              </div>
            </div>
            {freeMin > 0 && (
              <p className={`text-center text-[1.05rem] text-balance ${free ? "text-[var(--rose-ink)] font-medium" : "text-[var(--dark-muted)]"}`}>
                {free ? <Txt k="cart.summary.freeUnlocked" /> : <Txt k="cart.summary.addMoreForFree" vars={{ amount: formatPrice(freeMin - payTotal) }} />}
              </p>
            )}

            <Link href="/checkout" className="btn btn-rays w-full mt-9"><Txt k="cart.summary.checkoutButton" /></Link>

            {given.length > 0 && (
              <ul className="mt-7 space-y-3">
                {given.map((g) => (
                  <li key={g.variantId} className="flex items-center gap-3 text-base">
                    <span className="relative w-12 h-[3.75rem] shrink-0 bg-[var(--cream-dark)] overflow-hidden">{g.image && <Image src={g.image} alt="" fill sizes="48px" className="object-cover" />}</span>
                    <span className="flex-1 min-w-0">
                      <span className="block leading-tight text-[var(--dark)]">{giftLabel(g, lang)}</span>
                      <span className="gift-tag"><Txt k="cart.gift.tag" /></span>
                    </span>
                    <span className="text-end tabular-nums shrink-0"><s className="block text-[0.9rem] text-[var(--muted-ink)]">{formatPrice(g.price)}</s><span className="text-green-800">{formatPrice(0)}</span></span>
                  </li>
                ))}
              </ul>
            )}
            <dl className="mt-7 space-y-2 text-base text-[var(--dark-muted)]">
              <div className="flex justify-between"><dt><Txt k="cart.summary.subtotal" /></dt><dd className="tabular-nums text-[var(--dark)]">{formatPrice(cartTotal)}</dd></div>
              {orderOff > 0 && <div className="flex justify-between gap-4 text-green-800"><dt className="min-w-0 break-words">{offer?.ruleName || <Txt k="checkout.confirm.discount" />}</dt><dd className="tabular-nums shrink-0">−{formatPrice(orderOff)}</dd></div>}
              {freeAmount > 0 && <div className="flex justify-between text-green-800"><dt><Txt k="cart.summary.freeItem" /></dt><dd className="tabular-nums">−{formatPrice(freeAmount)}</dd></div>}
              {packTotal > 0 && <div className="flex justify-between"><dt><Txt k="cart.summary.packaging" /></dt><dd className="tabular-nums text-[var(--dark)]">{formatPrice(packTotal)}</dd></div>}
              <div className="flex justify-between gap-4"><dt><Txt k="cart.summary.shipping" /></dt><dd className="text-end">{free ? <Txt k="cart.summary.free" /> : <Txt k="cart.summary.calculatedAtCheckout" />}</dd></div>
            </dl>
            <div className="mt-5 space-y-1.5 text-base">
              {(showUnlocked || nextHint) && (
                <p className={nextHint ? "text-[var(--gold-ink)]" : "text-green-800"}>
                  {nextHint
                    ? <Txt k="cart.summary.addMoreForDiscount" vars={{ n: nextHint.minItems - itemCount, discount: off(nextHint) }} />
                    : <Txt k="cart.summary.discountUnlocked" vars={{ discount: off(unlocked!) }} />}
                </p>
              )}
              {doneGoals.map((r, i) => <p key={`d${i}`} className="text-green-800">{goalMsg(r, true)}</p>)}
              {nextGoal && <p className="text-[var(--gold-ink)]">{goalMsg(nextGoal, false)}</p>}
            </div>
            <Link href="/shop" className="ray-link mt-4"><Txt k="cart.summary.continueShopping" /></Link>
          </section>
        </div>
      </div>
    </div>
  );
}
