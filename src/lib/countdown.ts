import { cache } from "react";
import { prisma } from "@/lib/prisma";

const getOffer = cache((id: string) => prisma.discountRule.findUnique({ where: { id }, select: { isActive: true, startsAt: true, endsAt: true } }));

/**
 * When a countdown section (Admin > Pages) ends: the date typed there, or the end of one of the discounts.
 * null = there is nothing to count to: no date, or the discount is off, has not started, or has no end.
 */
async function endOf(content: Record<string, string>, now: number): Promise<number | null> {
  if (content.countTo && content.countTo !== "date") {
    const r = await getOffer(content.countTo);
    if (!r || !r.isActive || !r.endsAt || (r.startsAt && r.startsAt.getTime() > now)) return null;
    return r.endsAt.getTime();
  }
  const t = Date.parse(content.endsAt || "");
  return Number.isFinite(t) ? t : null;
}

/** What to show right now: the timer, the "time is up" text, or nothing at all */
export async function countdownState(content: Record<string, string>): Promise<{ show: "timer" | "done"; end: number; now: number } | null> {
  const now = Date.now();
  const end = await endOf(content, now);
  if (end === null) return null;
  if (end > now) return { show: "timer", end, now };
  return content.whenDone === "message" && content.doneText?.trim() ? { show: "done", end, now } : null;
}
