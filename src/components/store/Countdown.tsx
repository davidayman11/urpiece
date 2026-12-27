"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/components/store/TextsProvider";

const two = (n: number) => String(n).padStart(2, "0");

/**
 * The time left, over sixty short rays along the edge of the strip: one goes out every second and they are all lit
 * again when a minute is over.
 * It is worked out from the clock on every tick, so it is still right after the phone was locked or the tab was hidden.
 */
export default function Countdown({ end, now, rtl }: { /** Arabic: the rays go out from the other side */ rtl: boolean; /** when it ends */ end: number; /** the server's clock when the page was made */ now: number }) {
  const t = useT();
  const router = useRouter();
  const [left, setLeft] = useState(end - now);

  useEffect(() => {
    // a phone whose own clock is wrong follows the shop's clock
    const off = now - Date.now();
    const skew = Math.abs(off) > 90_000 ? off : 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = () => {
      clearTimeout(timer);
      const ms = end - (Date.now() + skew);
      setLeft(Math.max(0, ms));
      // time is up: load the page again, so the section goes (or shows its last message) and the prices are today's
      timer = ms > 0 ? setTimeout(tick, (ms % 1000) + 15) : setTimeout(() => router.refresh(), 1200);
    };
    tick();
    const awake = () => { if (!document.hidden) tick(); };
    document.addEventListener("visibilitychange", awake);
    window.addEventListener("pageshow", awake);
    return () => { clearTimeout(timer); document.removeEventListener("visibilitychange", awake); window.removeEventListener("pageshow", awake); };
  }, [end, now, router]);

  const s = Math.ceil(left / 1000);
  const gone = 100 - ((s <= 0 ? 0 : s % 60 || 60) / 60) * 100; // % of the rays that are out
  const parts = [
    { n: Math.floor(s / 86400), label: t("countdown.days"), text: String(Math.floor(s / 86400)) },
    { n: Math.floor(s / 3600) % 24, label: t("countdown.hours"), text: two(Math.floor(s / 3600) % 24) },
    { n: Math.floor(s / 60) % 60, label: t("countdown.minutes"), text: two(Math.floor(s / 60) % 60) },
    { n: s % 60, label: t("countdown.seconds"), text: two(s % 60) },
  ].slice(s >= 86400 ? 0 : 1);

  return (
    <>
      {/* read out without the seconds, so a screen reader isn't told every second */}
      <div role="timer" aria-label={parts.slice(0, -1).map((p) => `${p.n} ${p.label}`).join(", ")} className="count-parts">
        {parts.map((p) => (
          <span key={p.label} aria-hidden="true" className="count-part">
            <b className="font-serif">{p.text}</b>
            <span>{p.label}</span>
          </span>
        ))}
      </div>
      <div aria-hidden="true" className="count-ticks"><i /><i style={{ clipPath: rtl ? `inset(0 0 0 ${gone}%)` : `inset(0 ${gone}% 0 0)` }} /></div>
    </>
  );
}
