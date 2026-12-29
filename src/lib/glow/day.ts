/** The shop's day: it starts at midnight in Egypt, wherever the server or the customer is. */
const ZONE = "Africa/Cairo";
const parts = new Intl.DateTimeFormat("en-CA", { timeZone: ZONE, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
const read = (at: number) => Object.fromEntries(parts.formatToParts(at).map((p) => [p.type, Number(p.value)])) as Record<"year" | "month" | "day" | "hour" | "minute" | "second", number>;
/** how far Egypt's clock is ahead of UTC at this moment (it changes with summer time) */
const ahead = (at: number) => { const p = read(at); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(at / 1000) * 1000; };

/** "2026-12-29" */
export function shopDay(at = Date.now()): string {
  const p = read(at);
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

/** When the next day starts (the spins are new again) */
export function nextShopDay(at = Date.now()): number {
  const p = read(at);
  const today = shopDay(at);
  const half = 1_800_000;
  let t = Date.UTC(p.year, p.month - 1, p.day + 1) - ahead(at);
  // on the two nights a year when the clocks change, midnight is an hour earlier or later than it looks
  while (shopDay(t) === today) t += half;
  while (shopDay(t - 1) !== today) t -= half;
  return t;
}
