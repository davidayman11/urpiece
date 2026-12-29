import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin-auth";
import { glowRange } from "@/lib/glow/server";
import { placeGlow } from "@/lib/glow/place";
import { GLOW_KEY, PIECE_COUNTS, normalizeGlow, poolFilled } from "@/lib/glow/settings";

/** Save everything on Admin > Spin Your Glow */
export async function PUT(req: NextRequest) {
  const { error } = await requireAdmin();
  if (error) return error;
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return NextResponse.json({ error: "Nothing to save" }, { status: 400 });
  const s = normalizeGlow(body);
  if (s.on && !PIECE_COUNTS.some((n) => poolFilled(s.pools[n]))) return NextResponse.json({ error: "Choose products for at least one pool before you turn it on" }, { status: 400 });
  s.range = await glowRange(s);
  const value = JSON.stringify(s);
  await prisma.siteSetting.upsert({ where: { key: GLOW_KEY }, update: { value }, create: { key: GLOW_KEY, value } });
  if (s.on) await placeGlow();
  return NextResponse.json(s);
}
