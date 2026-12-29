import { NextRequest, NextResponse } from "next/server";
import { loadGlow, spin } from "@/lib/glow/server";
import { GLOW_KINDS, glowEmail, type GlowColor, type GlowType, type PieceCount } from "@/lib/glow/settings";

/** Spin Your Glow: one spin. The limit for the day is counted here, not in the browser. */
export async function POST(req: NextRequest) {
  const b = await req.json().catch(() => null);
  const email = glowEmail(b?.email);
  if (!email) return NextResponse.json({ error: "email" }, { status: 400 });
  const budget = Math.floor(Number(b.budget));
  const pieces = Number(b.pieces);
  const type: GlowType = pieces === 1 && GLOW_KINDS.includes(b.type) ? b.type : "all";
  if (!Number.isFinite(budget) || budget < 1 || budget > 1_000_000 || ![1, 2, 3].includes(pieces) || !["gift", "self"].includes(b.purpose) || !["gold", "silver", "all"].includes(b.color)) {
    return NextResponse.json({ error: "filters" }, { status: 400 });
  }
  try {
    const s = await loadGlow();
    if (!s.on) return NextResponse.json({ error: "off" }, { status: 404 });
    const r = await spin(email, { budget, purpose: b.purpose === "gift" ? "gift" : "self", pieces: pieces as PieceCount, color: b.color as GlowColor, type }, s);
    if (r.ok) return NextResponse.json({ state: r.state, id: r.id });
    // the limit is reached (maybe on another phone): the page shows the matches that are already there
    if (r.why === "limit") return NextResponse.json({ error: "limit", state: r.state }, { status: 429 });
    return NextResponse.json({ error: "none", low: r.low }, { status: 422 });
  } catch (e) {
    console.error("glow spin", e);
    return NextResponse.json({ error: "failed" }, { status: 500 });
  }
}
