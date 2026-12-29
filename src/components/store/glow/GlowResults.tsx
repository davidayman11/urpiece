"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import Rays from "@/components/store/Rays";
import { GiftIcon } from "@/components/store/GiftOffer";
import { goldBurst } from "@/components/store/glow/burst";
import { Txt, useLang, useT } from "@/components/store/TextsProvider";
import { cleanName, type GlowSettings } from "@/lib/glow/settings";
import { L } from "@/lib/localize";
import { useCartStore } from "@/lib/store/cart";
import { formatPrice } from "@/lib/utils";
import type { GlowChoiceView, GlowSpinView, GlowState } from "@/lib/glow/server";

interface Props {
  email: string; state: GlowState; open: string | null; onOpen: (tab: string) => void;
  /** the spin that just finished: what it unlocked is celebrated once */
  fresh: string | null; onCelebrated: () => void;
  onMark: (spin: string, choice: number, on: boolean) => void;
  pack: GlowSettings["pack"]; to: string; onTo: (to: string) => void;
  /** something went into the cart: the button it came from */
  onAdded: (button: HTMLElement) => void;
}

/** The matches of every spin of today, one tab each, and a tab with the ones that have a heart */
export default function GlowResults({ email, state, open, onOpen, fresh, onCelebrated, onMark, pack, to, onTo, onAdded }: Props) {
  const lang = useLang();
  const t = useT();
  const today = state.spins.filter((s) => s.today);
  const saved = state.spins.flatMap((spin) => spin.choices.filter((c) => c.saved).map((c) => ({ spin, c })));
  const tabs = [...today.map((s) => s.id), "saved"];
  const tab = open && tabs.includes(open) ? open : today.at(-1)?.id ?? "saved";
  const spin = today.find((s) => s.id === tab);
  const cards = spin ? spin.choices.map((c) => ({ spin, c })) : saved;
  const gift = cards.some((x) => x.spin.purpose === "gift");
  const name = pack.note ? cleanName(to) : "";

  const heart = async (s: GlowSpinView, c: GlowChoiceView) => {
    onMark(s.id, c.i, !c.saved);
    try {
      const res = await fetch("/api/glow/save", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, spin: s.id, choice: c.i, on: !c.saved }) });
      if (!res.ok) onMark(s.id, c.i, c.saved);
    } catch { /* offline: it stays in this browser */ }
  };

  const keys = (e: React.KeyboardEvent) => {
    const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const next = tabs[(tabs.indexOf(tab) + (lang === "ar" ? -d : d) + tabs.length) % tabs.length];
    onOpen(next);
    document.getElementById(`glow-tab-${next}`)?.focus();
  };

  return (
    <>
      <div className="glow-results-head">
        <h3 className="font-serif"><Txt k="glow.result.title" /></h3>
        <div role="tablist" aria-label={t("glow.result.title")} className="glow-tabs" onKeyDown={keys}>
          {tabs.map((id, i) => (
            <button key={id} id={`glow-tab-${id}`} type="button" role="tab" aria-selected={id === tab} aria-controls="glow-cards" tabIndex={id === tab ? 0 : -1} onClick={() => onOpen(id)}>
              {id === "saved" ? <><Heart on={saved.length > 0} /><Txt k="glow.tab.saved" />{saved.length > 0 && ` (${saved.length})`}</> : <Txt k="glow.tab" vars={{ n: today[i].number }} />}
            </button>
          ))}
        </div>
      </div>

      <div id="glow-cards" role="tabpanel" aria-labelledby={`glow-tab-${tab}`} key={tab}>
        {spin && (
          <p className="glow-asked">
            {formatPrice(spin.budget)} · <Txt k={`glow.pieces.${spin.pieces}`} />{spin.pieces === 1 && (spin.type ?? "all") !== "all" && <> · <Txt k={`glow.type.${spin.type}`} /></>} · <Txt k={`glow.color.${spin.color}`} /> · <Txt k={`glow.purpose.${spin.purpose}`} />
          </p>
        )}

        {spin && spin.choices.length > 0 && (spin.purpose === "gift" || spin.percent > 0) && <Unlocked spin={spin} fresh={fresh === spin.id} onCelebrated={onCelebrated} />}

        {gift && (
          <div className={`glow-pack ${pack.image ? "has-photo" : ""}`}>
            {pack.image && <span className="glow-pack-photo"><Image src={pack.image} alt="" fill sizes="(min-width: 768px) 220px, 38vw" className="object-cover" /></span>}
            <div className="glow-pack-words">
              <p className="glow-pack-title font-serif"><GiftIcon /> {L(lang, pack.title, pack.titleAr)}</p>
              {pack.text && <p className="glow-pack-text">{L(lang, pack.text, pack.textAr)}</p>}
              {pack.note && (
                <div className="glow-to">
                  <label htmlFor="glow-to"><Txt k="glow.note.label" /></label>
                  <input id="glow-to" type="text" maxLength={40} autoComplete="off" placeholder={t("glow.note.placeholder")} value={to} onChange={(e) => onTo(e.target.value)} />
                </div>
              )}
            </div>
            {pack.note && (
              <div className="glow-card-note" aria-hidden="true">
                <span className="wordmark">UrPiece<Rays grow="none" inner={0.5} reach={0.55} /></span>
                <p className="font-serif">{name ? <Txt k="glow.note.to" vars={{ name }} /> : <Txt k="glow.note.empty" />}</p>
              </div>
            )}
          </div>
        )}

        {cards.length === 0 && <p className="glow-empty"><Txt k="glow.saved.empty" /></p>}
        <ul className={`glow-cards is-${cards.length}`}>
          {cards.map(({ spin: s, c }) => (
            <Match key={`${s.id}-${c.i}`} spin={s} c={c} pack={pack} name={s.purpose === "gift" ? name : ""} onHeart={() => heart(s, c)} onAdded={onAdded} />
          ))}
        </ul>
        {spin && spin.choices.length > 0 && spin.choices.length < spin.want && <p className="glow-empty"><Txt k="glow.fewer" /></p>}
      </div>
    </>
  );
}

/** What this spin unlocked: the discount, or the gift packaging */
function Unlocked({ spin, fresh, onCelebrated }: { spin: GlowSpinView; fresh: boolean; onCelebrated: () => void }) {
  const ribbon = useRef<HTMLSpanElement>(null);
  const [shine, setShine] = useState(false);
  useEffect(() => {
    if (!fresh) return;
    // the page is still scrolling to the matches: wait until the ribbon stands still
    let frame = 0, last = NaN, still = 0;
    const start = performance.now();
    const look = () => {
      const r = ribbon.current?.getBoundingClientRect();
      if (!r) return;
      still = Math.abs(r.top - last) < 1 ? still + 1 : 0;
      last = r.top;
      if (still < 5 && performance.now() - start < 2000) { frame = requestAnimationFrame(look); return; }
      if (r.top < window.innerHeight && r.bottom > 0) goldBurst(r.left + r.width / 2, r.top + r.height / 2, 0.45);
      setShine(true);
      onCelebrated();
    };
    frame = requestAnimationFrame(look);
    return () => cancelAnimationFrame(frame);
  }, [fresh, onCelebrated]);
  return (
    <p className={`glow-won ${shine ? "is-fresh" : ""}`}>
      <span ref={ribbon} className="font-serif">{spin.purpose === "gift" ? <Txt k="glow.won.gift" /> : <Txt k="glow.won.self" vars={{ percent: spin.percent }} />}</span>
    </p>
  );
}

function Match({ spin, c, pack, name, onHeart, onAdded }: { spin: GlowSpinView; c: GlowChoiceView; pack: GlowSettings["pack"]; name: string; onHeart: () => void; onAdded: (el: HTMLElement) => void }) {
  const lang = useLang();
  const t = useT();
  const addItem = useCartStore((s) => s.addItem);
  const [added, setAdded] = useState(0);
  const gift = spin.purpose === "gift";

  const add = (e: React.MouseEvent<HTMLButtonElement>) => {
    const names = (l: "en" | "ar") => c.pieces.map((p) => L(l, p.name, p.nameAr)).join(" + ");
    const options = (l: "en" | "ar") => c.pieces.map((p) => (p.option ? L(l, p.option, p.optionAr) : "")).filter(Boolean).join(" + ");
    const box = (l: "en" | "ar") => [L(l, pack.title, pack.titleAr), name && t("glow.note.to", { name })].filter(Boolean).join(" · ");
    addItem({
      productId: "glow",
      variantId: `${spin.id}|${c.i}`,
      productName: c.bundle?.name ?? names("en"),
      productNameAr: c.bundle ? c.bundle.nameAr : names("ar"),
      variantName: c.bundle ? names("en") : options("en"),
      variantNameAr: c.bundle ? names("ar") : options("ar"),
      price: c.pay,
      image: c.pieces[0]?.image ?? "",
      quantity: 1,
      ...(gift ? { packagingName: box("en"), packagingNameAr: box("ar"), packagingPrice: 0 } : {}),
      glow: { spin: spin.id, choice: c.i, to: name || undefined, percent: spin.percent, set: !!c.bundle, pieces: c.pieces.map((p) => ({ variantId: p.variantId, name: p.name, nameAr: p.nameAr, image: p.image })) },
    });
    onAdded(e.currentTarget);
    setAdded((n) => n + 1);
    setTimeout(() => setAdded((n) => Math.max(0, n - 1)), 2200);
  };

  return (
    <li className="glow-match">
      <div className={`glow-photo glow-pics is-${c.pieces.length}`}>
        {c.pieces.map((p) => (
          <Link key={p.variantId} href={p.href} tabIndex={-1} aria-hidden="true">
            {p.image && <Image src={p.image} alt="" fill sizes={c.pieces.length === 1 ? "(min-width: 1024px) 400px, 80vw" : "(min-width: 1024px) 200px, 40vw"} className="object-cover" />}
          </Link>
        ))}
        {gift ? <span className="glow-badge is-gift"><GiftIcon /><Txt k="glow.gift.badge" /></span> : spin.percent > 0 && <span className="glow-badge"><Txt k="glow.self.badge" vars={{ percent: spin.percent }} /></span>}
        <button type="button" className={`glow-heart ${c.saved ? "is-on" : ""}`} aria-pressed={c.saved} aria-label={t("glow.save")} onClick={onHeart}><Heart on={c.saved} /></button>
      </div>
      <h4 className="font-serif">{c.bundle ? L(lang, c.bundle.name, c.bundle.nameAr) : <Txt k="glow.choice" vars={{ n: c.i + 1 }} />}</h4>
      <ul className="glow-pieces">
        {c.pieces.map((p) => (
          <li key={p.variantId}><Link href={p.href}>{L(lang, p.name, p.nameAr)}</Link>{p.option && <span> · {L(lang, p.option, p.optionAr)}</span>}</li>
        ))}
      </ul>
      <p className="glow-price tabular-nums">
        <b className="font-serif">{formatPrice(c.pay)}</b>
        {c.list > c.pay && <s>{formatPrice(c.list)}</s>}
      </p>
      <button type="button" className={`btn btn-rays ${added ? "is-added" : ""}`} disabled={c.soldOut} onClick={add}><Txt k={c.soldOut ? "glow.soldOut" : added ? "glow.added" : "glow.add"} /></button>
    </li>
  );
}

const Heart = ({ on }: { on: boolean }) => (
  <svg width="19" height="19" viewBox="0 0 24 24" fill={on ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 20.300C7 16.700 3.500 13.400 3.500 9.300 3.500 6.700 5.500 4.800 7.900 4.800c1.700 0 3.200.9 4.100 2.400.9-1.500 2.400-2.400 4.100-2.400 2.400 0 4.400 1.900 4.400 4.500 0 4.100-3.500 7.400-8.500 11z" />
  </svg>
);
