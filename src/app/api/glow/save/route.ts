import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { parseJson } from "@/lib/utils";
import { choicesOf } from "@/lib/glow/server";
import { glowEmail } from "@/lib/glow/settings";

/** Spin Your Glow: put a heart on a match, or take it off */
export async function POST(req: NextRequest) {
  const b = await req.json().catch(() => null);
  const email = glowEmail(b?.email);
  if (!email || typeof b.spin !== "string" || !Number.isInteger(b.choice)) return NextResponse.json({ error: "bad" }, { status: 400 });
  try {
    const row = await prisma.glowSpin.findUnique({ where: { id: b.spin } });
    if (!row || row.email !== email || !choicesOf(row)[b.choice]) return NextResponse.json({ error: "gone" }, { status: 404 });
    const saved = parseJson<number[]>(row.saved, []).filter((i) => i !== b.choice);
    if (b.on === true) saved.push(b.choice);
    await prisma.glowSpin.update({ where: { id: row.id }, data: { saved: JSON.stringify(saved) } });
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("glow save", e);
    return NextResponse.json({ error: "failed" }, { status: 500 });
  }
}
