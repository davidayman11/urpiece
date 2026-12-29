"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import Rays from "@/components/store/Rays";
import GlowResults from "@/components/store/glow/GlowResults";
import { Txt, useT } from "@/components/store/TextsProvider";
import { goldBurst } from "@/components/store/glow/burst";
import { currentState, useGlowStore } from "@/lib/store/glow";
import { glowEmail, type GlowColor, type GlowPurpose, type GlowKind, type GlowSettings, type GlowType, type PieceCount } from "@/lib/glow/settings";
import { formatPrice } from "@/lib/utils";
import type { GlowState } from "@/lib/glow/server";

interface Props {
  title: string; subtitle: string; limit: number; celebrate: string;
  pack: GlowSettings["pack"];
  /** the numbers of pieces that have something in their pool */
  pieces: PieceCount[];
  /** the types to choose from for one piece (none = there is only one type, so it isn't asked) */
  types: GlowKind[];
  range: GlowSettings["range"];
  /** on its own page the title is the h1 */
  page?: boolean;
}

const RAYS = 72;
const THINK = 1800; // ms
const post = (url: string, body: unknown) => fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** "١٢٠٠", "1,200" -> 1200 */
const digits = (s: string) => s.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 1632)).replace(/\D/g, "").slice(0, 6);

/** One question with its answers next to each other */
function Choose<T extends string | number>({ name, legend, value, options, onChange }: { name: string; legend: string; value: T; options: { value: T; text: string; dot?: string }[]; onChange: (v: T) => void }) {
  return (
    <fieldset className="glow-ask">
      <legend><Txt k={legend} /></legend>
      <div className={`glow-seg ${options.length > 3 ? `is-many is-${options.length}` : ""}`}>
        {options.map((o) => (
          <label key={o.value}>
            <input type="radio" name={name} checked={value === o.value} onChange={() => onChange(o.value)} />
            <span>{o.dot && <i aria-hidden="true" className={`glow-dot is-${o.dot}`} />}<Txt k={o.text} /></span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** The time until midnight in Egypt, by the shop's clock */
function useTimeLeft(until: number | null, skew: number, onDone: () => void) {
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    if (until === null) return;
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      clearTimeout(timer);
      const ms = until - (Date.now() + skew);
      setLeft(Math.max(0, ms));
      if (ms > 0) timer = setTimeout(tick, (ms % 1000) + 15);
      else onDone();
    };
    timer = setTimeout(tick, 0);
    const awake = () => { if (!document.hidden) tick(); };
    document.addEventListener("visibilitychange", awake);
    return () => { clearTimeout(timer); document.removeEventListener("visibilitychange", awake); };
  }, [until, skew, onDone]);
  return until === null ? null : left;
}

export default function GlowSpinner({ title, subtitle, limit, celebrate, pack, pieces, types, range, page }: Props) {
  const Title = page ? "h1" : "h2";
  const t = useT();
  const { email, state: kept, skew, filters, to, setEmail, setState, setFilters, setTo, mark } = useGlowStore();
  const [now, setNow] = useState(0); // only moves when a new day starts
  const state = currentState(kept, now);
  const max = state?.limit ?? limit;
  const used = Math.min(state?.used ?? 0, max);
  const out = !!email && used >= max;

  // ---- what the customer asks for (kept for the next visit)
  const step = 50;
  const usual = Math.min(range.high, Math.max(range.low, Math.round((range.low + (range.high - range.low) * 0.35) / step) * step));
  const [typed, setTyped] = useState<string | null>(null); // while the number is being typed it may be anything
  const budget = typed !== null ? Number(typed) || 0 : filters.budget ?? usual;
  const purpose: GlowPurpose = filters.purpose ?? "self";
  const count: PieceCount = filters.pieces && pieces.includes(filters.pieces) ? filters.pieces : pieces[0];
  const color: GlowColor = filters.color ?? "all";
  const askType = count === 1 && types.length > 0;
  const type: GlowType = askType && filters.type && (types as GlowType[]).includes(filters.type) ? filters.type : "all";

  const ask = (f: Parameters<typeof setFilters>[0]) => { setFilters(f); setMessage(""); };

  const [thinking, setThinking] = useState<0 | 1 | 2>(0);
  const [message, setMessage] = useState("");
  const [open, setOpen] = useState<string | null>(null); // the spin that is shown below
  const [fresh, setFresh] = useState<string | null>(null); // the spin that just finished, until what it unlocked was celebrated
  const [won, setWon] = useState(""); // the same news for screen readers
  const celebrated = useCallback(() => setFresh(null), []);
  const results = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLInputElement>(null);

  // ---- the email
  const [draft, setDraft] = useState("");
  const [wrong, setWrong] = useState(false);
  const [checking, setChecking] = useState(false);

  /** the real count and matches, from the database (another phone may have spun). Without a connection the saved ones stay. */
  const refresh = useCallback(async (who: string) => {
    try {
      const res = await post("/api/glow/status", { email: who });
      if (!res.ok) return;
      const fresh: GlowState = await res.json();
      if (useGlowStore.getState().email === who) setState(fresh);
    } catch { /* offline: the spins saved in this browser are shown */ }
  }, [setState]);
  useEffect(() => { if (email) void refresh(email); }, [email, refresh]);

  const start = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!glowEmail(draft)) return setWrong(true);
    setChecking(true);
    await wait(250);
    setEmail(draft.trim().toLowerCase());
    setChecking(false);
    setMessage("");
  };
  const another = () => { setDraft(""); setWrong(false); setMessage(""); setOpen(null); setEmail(""); };

  // ---- the next day
  const newDay = useCallback(() => { setNow(Date.now() + skew + 1000); if (email) void refresh(email); }, [email, refresh, skew]);
  const left = useTimeLeft(state && state.used > 0 ? state.resetAt : null, skew, newDay);

  const spin = async () => {
    if (thinking || out) return;
    if (budget < 1) { setMessage(t("glow.budget.invalid")); box.current?.focus(); return; }
    setMessage("");
    setWon("");
    setThinking(1);
    const second = setTimeout(() => setThinking(2), THINK / 2);
    try {
      const [res] = await Promise.all([post("/api/glow/spin", { email, budget, purpose, pieces: count, color, type }), wait(THINK)]);
      const d = await res.json().catch(() => ({}));
      if (d.state) setState(d.state);
      if (res.ok) {
        setOpen(d.id);
        setFresh(d.id);
        const done = (d.state as GlowState).spins.find((s) => s.id === d.id);
        if (done?.purpose === "gift") setWon(t("glow.won.gift"));
        else if (done?.percent) setWon(t("glow.won.self", { percent: done.percent }));
        // let the matches be drawn, then bring them into view
        requestAnimationFrame(() => requestAnimationFrame(() => { results.current?.scrollIntoView({ block: "start" }); results.current?.focus({ preventScroll: true }); }));
      } else if (d.error === "none") setMessage(d.low ? t("glow.none", { amount: formatPrice(d.low) }) : t("glow.noneAll"));
      else if (d.error !== "limit") setMessage(t("glow.error"));
    } catch { setMessage(t("glow.error")); }
    clearTimeout(second);
    setThinking(0);
  };

  // ---- the celebration
  const [party, setParty] = useState(0);
  const celebrateFrom = (el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    goldBurst(r.left + r.width / 2, r.top);
    setWon("");
    setParty((n) => n + 1);
  };
  useEffect(() => { if (!party) return; const timer = setTimeout(() => setParty(0), 7000); return () => clearTimeout(timer); }, [party]);

  const lit = out && left !== null ? Math.ceil((left / 86_400_000) * RAYS) : Math.round(RAYS * Math.min(1, Math.max(0.03, (budget - range.low * 0.6) / Math.max(1, range.high - range.low * 0.6))));
  const time = (ms: number) => { const s = Math.ceil(ms / 1000); return s >= 3600 ? t("glow.time", { h: Math.floor(s / 3600), m: Math.floor(s / 60) % 60 }) : t("glow.time.short", { m: Math.floor(s / 60), s: s % 60 }); };

  return (
    <div className="glow-in">
      <div className="glow-head">
        <div>
          <Title className="font-serif glow-title">{title.split(/(\p{Extended_Pictographic}\uFE0F?)/u).map((x, i) => (i % 2 ? <span key={i} className="glow-emoji">{x}</span> : x))}</Title>
          <p className="glow-sub">{subtitle}</p>
        </div>
        <p className="glow-left">
          {max <= 10 && <span aria-hidden="true" className="glow-bars">{Array.from({ length: max }, (_, i) => <i key={i} className={i < max - used ? "is-on" : ""} />)}</span>}
          <Txt k="glow.left" vars={{ left: max - used, max }} />
        </p>
      </div>

      <div className="glow-main">
        <div>
          <div className={`glow-sun ${thinking ? "is-spinning" : ""}`}>
            <Rays count={RAYS} lit={lit} full place="center" inner={0.72} reach={0.28} />
            {thinking ? (
              <p className="glow-think font-serif" role="status"><span key={thinking}><Txt k={thinking === 1 ? `glow.think.${color}` : "glow.think.budget"} /></span></p>
            ) : out ? (
              <p className="glow-think font-serif" role="timer">{left !== null && <Txt k="glow.unlock" vars={{ time: time(left) }} />}</p>
            ) : (
              <div className="glow-budget">
                <label htmlFor="glow-budget"><Txt k="glow.budget" /></label>
                <span className="font-serif" dir="ltr">
                  <small>EGP</small>
                  <input
                    ref={box} id="glow-budget" type="text" inputMode="numeric" autoComplete="off" enterKeyHint="done"
                    value={typed ?? String(budget)} style={{ width: `${Math.max(2, (typed ?? String(budget)).length)}ch` }}
                    onChange={(e) => { const v = digits(e.target.value); setTyped(v); if (Number(v) > 0) ask({ budget: Number(v) }); }}
                    onBlur={() => setTyped((v) => (Number(v) > 0 ? null : v))}
                    onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
                  />
                </span>
              </div>
            )}
          </div>
          {!out && (
            <input
              type="range" className="glow-range" aria-label={t("glow.budget.input")} aria-valuetext={formatPrice(budget)} disabled={!!thinking}
              min={range.low} max={range.high} step={step} value={Math.min(range.high, Math.max(range.low, budget))}
              style={{ "--at": `${((Math.min(range.high, Math.max(range.low, budget)) - range.low) / Math.max(1, range.high - range.low)) * 100}%` } as React.CSSProperties}
              onChange={(e) => { setTyped(null); ask({ budget: Number(e.target.value) }); }}
            />
          )}
        </div>

        <div className="glow-panel">
          {!email ? (
            <form onSubmit={start} noValidate>
              <label className="glow-label" htmlFor="glow-email"><Txt k="glow.email.label" /></label>
              <div className="glow-email">
                <input
                  id="glow-email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} dir="ltr" maxLength={254}
                  placeholder={t("glow.email.placeholder")} value={draft} aria-invalid={wrong} aria-describedby="glow-email-note"
                  onChange={(e) => { setDraft(e.target.value); if (wrong && glowEmail(e.target.value)) setWrong(false); }}
                  onBlur={() => { if (draft.trim()) setWrong(!glowEmail(draft)); }}
                />
                <button type="submit" className="btn" disabled={checking}><Txt k="glow.email.button" /></button>
              </div>
              <p id="glow-email-note" className={`glow-note ${wrong ? "is-wrong" : ""}`} role={wrong ? "alert" : undefined}>{wrong ? t("glow.email.invalid") : <Txt k="glow.email.note" />}</p>
            </form>
          ) : (
            <>
              {out ? (
                <p className="glow-done font-serif"><Txt k="glow.done" /></p>
              ) : (
                <div className="glow-asks" inert={!!thinking}>
                  <Choose name="glow-purpose" legend="glow.purpose" value={purpose} onChange={(v) => ask({ purpose: v })} options={[{ value: "gift", text: "glow.purpose.gift" }, { value: "self", text: "glow.purpose.self" }]} />
                  <Choose name="glow-pieces" legend="glow.pieces" value={count} onChange={(v) => ask({ pieces: v })} options={pieces.map((n) => ({ value: n, text: `glow.pieces.${n}` }))} />
                  {askType && <Choose name="glow-type" legend="glow.type" value={type} onChange={(v) => ask({ type: v })} options={[...types.filter((k) => k !== "other"), "all" as const, ...types.filter((k) => k === "other")].map((k) => ({ value: k, text: `glow.type.${k}` }))} />}
                  <Choose name="glow-color" legend="glow.color" value={color} onChange={(v) => ask({ color: v })} options={(["gold", "silver", "all"] as const).map((c) => ({ value: c, text: `glow.color.${c}`, dot: c }))} />
                </div>
              )}
              <button type="button" className={`btn btn-rays glow-go ${thinking ? "is-added" : ""}`} disabled={out || !!thinking} onClick={spin}><Txt k="glow.spin" /></button>
              <p className="glow-note is-wrong" role="alert">{message}</p>
              <p className="glow-who"><bdi>{email}</bdi> <button type="button" onClick={another} disabled={!!thinking}><Txt k="glow.email.change" /></button></p>
            </>
          )}
        </div>
      </div>

      {email && state && state.spins.length > 0 && (
        <div ref={results} tabIndex={-1} className="glow-results">
          <GlowResults email={email} state={state} open={open} onOpen={setOpen} fresh={fresh} onCelebrated={celebrated} onMark={mark} pack={pack} to={to} onTo={setTo} onAdded={celebrateFrom} />
        </div>
      )}

      <p className="sr-only" aria-live="polite">{party > 0 ? celebrate : won}</p>
      {party > 0 && createPortal(
        <div data-font-area="glow" className="glow-toast" key={party}>
          <p className="font-serif" aria-hidden="true">{celebrate}</p>
          <Link href="/cart" className="ray-link"><Txt k="glow.toast.cart" /></Link>
          <button type="button" onClick={() => setParty(0)} aria-label={t("glow.toast.close")}>×</button>
        </div>,
        document.body
      )}
    </div>
  );
}
