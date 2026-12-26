"use client";

import { useEffect, useRef, useState } from "react";
import { useT, useLang } from "@/components/store/TextsProvider";

interface Props {
  /** the section heading (SunHead); the rays start at its last word */
  head?: React.ReactNode;
  /** cards; each one is wrapped in <div data-ray> */
  children: React.ReactNode;
  /** row = swipe / arrows, grid = all shown, slits = narrow doors on a computer, a swipe row on a phone */
  layout?: "row" | "grid" | "slits";
  auto?: boolean;
  seconds?: number;
  /** "View all" link shown under the cards */
  more?: React.ReactNode;
  className?: string;
}

const SVG = "http://www.w3.org/2000/svg";
const MAX_RAYS = 24;

/**
 * Under the heading hangs a half sun with one ray for every card. It opens like a hand fan as you scroll to it.
 * The ray of the card you are looking at is lit: with a mouse it reaches the card, on a phone the light walks
 * along the fan as you swipe. The lit card gets a sweep of light from the same direction.
 */
export default function SunRow({ head, children, layout = "row", auto = false, seconds = 4, more, className = "" }: Props) {
  const t = useT();
  const rtl = useLang() === "ar";
  const root = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const row = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ start: true, end: true });
  const swipes = layout !== "grid";

  useEffect(() => {
    const rootEl = root.current, svgEl = svg.current, rowEl = row.current;
    if (!rootEl || !svgEl || !rowEl) return;
    const items = [...rowEl.querySelectorAll<HTMLElement>("[data-ray]")];
    if (items.length === 0) return;
    const word = rootEl.querySelector<HTMLElement>("[data-sun-word]");
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const mouse = matchMedia("(hover: hover) and (pointer: fine)").matches;

    // k = how far each ray has grown (0 = not there, 1 = its full length)
    const make = (cls: string) => { const el = document.createElementNS(SVG, "line"); el.setAttribute("class", cls); svgEl.appendChild(el); return el; };
    const rays = word && items.length > 3 ? items.slice(0, MAX_RAYS).map((_, i) => ({ el: make("sun-ray"), short: 0.62 + ((i * 7) % 5) * 0.09, far: 0 })) : [];

    let active = -1, picked = -1, seen = false, raf = 0, until = 0, last = 0;
    let paused = false, resume = 0;

    const setActive = (i: number) => {
      if (i === active) return;
      items[active]?.classList.remove("is-lit");
      items[i]?.classList.add("is-lit");
      active = i;
      if (layout === "slits") until = performance.now() + 800; // the doors are moving: keep aiming
    };

    const draw = (now: number) => {
      raf = 0;
      const dt = Math.min(48, now - last || 16); last = now;
      const base = rootEl.getBoundingClientRect();
      const rects = items.map((el) => el.getBoundingClientRect());
      const box = rowEl.getBoundingClientRect();

      // where the light comes from: just inside the end of the heading's last line
      let ox = 0, oy = 0, em = 40, block: DOMRect | null = null;
      if (word) {
        const lines = word.getClientRects();
        const line = lines[lines.length - 1] ?? word.getBoundingClientRect();
        block = word.getBoundingClientRect();
        em = parseFloat(getComputedStyle(word).fontSize) || 40;
        ox = rtl ? line.left + em * 0.3 : line.right - em * 0.3;
        oy = line.top + line.height * 0.52;
      }

      // the card being looked at: the one hovered / focused, else the first full one (phone) or the nearest to the light
      if (picked >= 0) setActive(picked);
      else if (layout === "slits" && box.width >= 860) setActive(active < 0 ? 0 : active);
      else {
        const first = rects[0].width / 2 + parseFloat(getComputedStyle(rowEl).paddingInlineStart || "0");
        const ref = mouse && word ? ox : rtl ? box.right - first : box.left + first;
        let best = 0, d = Infinity;
        rects.forEach((r, i) => { const v = Math.abs(r.left + r.width / 2 - ref); if (r.top - rects[0].top < 8 && v < d) { d = v; best = i; } });
        setActive(best);
      }

      let busy = now < until;
      const ease = still ? 1 : 1 - Math.exp(-dt / 130);
      const step = (v: number, goal: number) => { const n = v + (goal - v) * ease; if (Math.abs(goal - n) > 0.003) { busy = true; return n; } return goal; };

      if (block) {
        // closed (one line, straight down) when the heading comes in at the bottom of the screen, open by the middle of it
        const p = still ? 1 : Math.min(1, Math.max(0, (innerHeight * 0.96 - block.bottom) / (innerHeight * 0.4)));
        const open = 1 - Math.pow(1 - p, 2.2);
        const half = Math.min(78, 22 + rays.length * 9);
        const order = rects.slice(0, rays.length).map((c, i) => ({ i, x: c.left + (c.top - rects[0].top) * 0.001 })).sort((m, n) => m.x - n.x).map((c) => c.i);
        const swipe = layout !== "grid" && !(layout === "slits" && box.width >= 860);
        const sx = ox + (rtl ? 1 : -1) * em * 0.1, sy = block.bottom - em * 0.02;
        const floor = rects[0].top - sy; // room between the heading and the photos
        rays.forEach((r, i) => {
          const c = rects[i];
          const place = layout === "grid" ? (rtl ? rays.length - 1 - i : i) : order.indexOf(i);
          const rest = ((90 + (rays.length > 1 ? half - (2 * half * place) / (rays.length - 1) : 0) * open) * Math.PI) / 180;
          r.far = step(r.far, i === active ? 1 : 0);
          const lit = r.far * open;
          const cx = c.left + c.width / 2;
          const aim = mouse && c.top - rects[0].top < 8 && (!swipe || (cx > box.left && cx < box.right));
          let dx = Math.cos(rest), dy = Math.sin(rest), long = Math.min(em * 2.3, (floor - 6) / Math.max(0.2, dy));
          if (aim) {
            const L = Math.hypot(cx - sx, floor - 6) || 1;
            dx = dx * (1 - lit) + ((cx - sx) / L) * lit; dy = dy * (1 - lit) + ((floor - 6) / L) * lit;
            const n = Math.hypot(dx, dy) || 1; dx /= n; dy /= n; long = L;
          }
          const from = Math.min(em * (0.34 + (i % 3) * 0.05), long * 0.6);
          // a resting ray stops above the photos
          const short = Math.max(0, Math.min(em * r.short, (floor - em * 0.2) / Math.max(0.2, dy) - from)) * (0.35 + 0.65 * open);
          const to = from + short + (long - from - short) * lit;
          r.el.setAttribute("x1", (sx + dx * from - base.left).toFixed(1)); r.el.setAttribute("y1", (sy + dy * from - base.top).toFixed(1));
          r.el.setAttribute("x2", (sx + dx * to - base.left).toFixed(1)); r.el.setAttribute("y2", (sy + dy * to - base.top).toFixed(1));
          r.el.style.opacity = p < 0.02 ? "0" : String((mouse ? 0.5 : 0.36) + (mouse ? 0.5 : 0.64) * lit);
          r.el.classList.toggle("is-on", lit > 0.5);
          if (i === active) items[i].style.setProperty("--ray", `${Math.round((Math.atan2(dy, dx) * 180) / Math.PI)}deg`);
        });
      }
      if (busy) kick();
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(draw); };

    const measure = () => {
      const max = rowEl.scrollWidth - rowEl.clientWidth, pos = Math.abs(rowEl.scrollLeft);
      setEdge((e) => { const n = { start: pos < 4, end: max - pos < 4 }; return e.start === n.start && e.end === n.end ? e : n; });
    };
    const indexOf = (target: EventTarget | null) => items.findIndex((el) => el.contains(target as Node));
    const onOver = (e: PointerEvent) => { if (e.pointerType !== "mouse") return; paused = true; const i = indexOf(e.target); if (i >= 0 && i !== picked) { picked = i; kick(); } };
    const onLeave = (e: PointerEvent) => { if (e.pointerType !== "mouse") return; paused = false; picked = -1; kick(); };
    const onFocus = (e: FocusEvent) => { const i = indexOf(e.target); if (i >= 0 && (e.target as HTMLElement).matches(":focus-visible")) { picked = i; paused = true; kick(); } };
    const onBlur = (e: FocusEvent) => { if (!rowEl.contains(e.relatedTarget as Node)) { picked = -1; paused = false; kick(); } };
    const onTouch = () => { paused = true; clearTimeout(resume); resume = window.setTimeout(() => { paused = false; }, 5000); };
    const onScroll = () => { measure(); if (!rowEl.matches(":hover") || !mouse) picked = -1; kick(); };

    rowEl.addEventListener("pointerover", onOver);
    rowEl.addEventListener("pointerleave", onLeave);
    rowEl.addEventListener("focusin", onFocus);
    rowEl.addEventListener("focusout", onBlur);
    rowEl.addEventListener("touchstart", onTouch, { passive: true });
    rowEl.addEventListener("scroll", onScroll, { passive: true });
    // the fan follows the page scroll, but only while this section is near the screen
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { seen = true; addEventListener("scroll", kick, { passive: true }); kick(); } else removeEventListener("scroll", kick);
    }, { rootMargin: "10% 0px" });
    io.observe(rootEl);
    const ro = new ResizeObserver(() => { measure(); kick(); });
    ro.observe(rootEl);
    document.fonts?.ready.then(kick);
    measure();
    kick();

    // "moves by itself": next card every few seconds, back to the first after the last
    const timer = auto && !still ? setInterval(() => {
      if (paused || document.hidden || !seen) return;
      const r = rowEl.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) return;
      const max = rowEl.scrollWidth - rowEl.clientWidth;
      if (max <= 4) { if (layout === "slits") { setActive((active + 1) % items.length); kick(); } return; }
      const step = items[0].offsetWidth + 16;
      if (max - Math.abs(rowEl.scrollLeft) < step * 0.6) rowEl.scrollTo({ left: 0, behavior: "smooth" });
      else rowEl.scrollBy({ left: step * (rtl ? -1 : 1), behavior: "smooth" });
    }, Math.max(1, seconds) * 1000) : 0;

    return () => {
      cancelAnimationFrame(raf); clearInterval(timer); clearTimeout(resume);
      io.disconnect(); ro.disconnect(); removeEventListener("scroll", kick);
      rowEl.removeEventListener("pointerover", onOver);
      rowEl.removeEventListener("pointerleave", onLeave);
      rowEl.removeEventListener("focusin", onFocus);
      rowEl.removeEventListener("focusout", onBlur);
      rowEl.removeEventListener("touchstart", onTouch);
      rowEl.removeEventListener("scroll", onScroll);
      items[active]?.classList.remove("is-lit");
      svgEl.replaceChildren();
    };
  }, [auto, seconds, rtl, layout, children]);

  const go = (dir: 1 | -1) => {
    const card = row.current?.querySelector<HTMLElement>("[data-ray]");
    row.current?.scrollBy({ left: dir * ((card?.offsetWidth ?? 240) + 16) * (rtl ? -1 : 1), behavior: "smooth" });
  };

  return (
    <div ref={root} className={`sun-block ${head ? "has-head" : ""} ${className}`}>
      <svg ref={svg} className="sun-rays" aria-hidden="true" />
      {head}
      <div ref={row} className={`sun-items sun-${layout}`}>{children}</div>
      {(more || swipes) && (
        <div className="sun-foot">
          {more}
          {swipes && !(edge.start && edge.end) && (
            <div className="sun-arrows">
              <button type="button" onClick={() => go(-1)} disabled={edge.start} aria-label={t("reviews.prev")}>
                <svg className="flip-rtl" width="18" height="10" viewBox="0 0 18 10" fill="none" aria-hidden="true"><path d="M17 5H1M5 1L1 5l4 4" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
              </button>
              <button type="button" onClick={() => go(1)} disabled={edge.end} aria-label={t("reviews.next")}>
                <svg className="flip-rtl" width="18" height="10" viewBox="0 0 18 10" fill="none" aria-hidden="true"><path d="M1 5h16M13 1l4 4-4 4" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
