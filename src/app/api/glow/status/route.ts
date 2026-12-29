import { NextRequest, NextResponse } from "next/server";
import { glowState, loadGlow } from "@/lib/glow/server";
import { glowEmail } from "@/lib/glow/settings";

/** Spin Your Glow: the spins this email has left today, and its matches. (POST, so the email is never part of a link) */
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const email = glowEmail(body?.email);
  if (!email) return NextResponse.json({ error: "email" }, { status: 400 });
  try {
    const s = await loadGlow();
    if (!s.on) return NextResponse.json({ error: "off" }, { status: 404 });
    return NextResponse.json(await glowState(email, s));
  } catch (e) {
    console.error("glow status", e);
    return NextResponse.json({ error: "failed" }, { status: 500 });
  }
}
