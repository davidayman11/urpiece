import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { MAX_HEADER_LINKS, normalizeHeader } from "@/lib/header-links";
import { saveHeader } from "@/lib/header-links-server";
import { SITE_URL } from "@/lib/site-url";

/** Save the links of the header (Admin > Header Navigation) */
export async function PUT(req: NextRequest) {
  const { error } = await requireAdmin();
  if (error) return error;
  const body = await req.json().catch(() => null);
  const sent = body?.links;
  if (Array.isArray(sent) && sent.length > MAX_HEADER_LINKS) return NextResponse.json({ error: `The header can have up to ${MAX_HEADER_LINKS} links` }, { status: 400 });
  const links = normalizeHeader(sent);
  if (!links) return NextResponse.json({ error: "Nothing to save" }, { status: 400 });
  // a full address of this same shop is one of its own pages
  for (const l of links) if (l.url === SITE_URL || l.url.startsWith(`${SITE_URL}/`)) l.url = l.url.slice(SITE_URL.length) || "/";
  const saved = await saveHeader(links);
  return "error" in saved ? NextResponse.json(saved, { status: 400 }) : NextResponse.json(saved);
}
