import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

/** How full the free image storage (Cloudinary) is, so the limit never surprises us again. */
export async function GET() {
  const { error } = await requireAdmin();
  if (error) return error;
  const { CLOUDINARY_CLOUD_NAME: cloud, CLOUDINARY_API_KEY: key, CLOUDINARY_API_SECRET: secret } = process.env;
  if (!cloud || !key || !secret) return NextResponse.json({ provider: "other" });
  try {
    const res = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/usage`, {
      headers: { Authorization: "Basic " + Buffer.from(`${key}:${secret}`).toString("base64") },
      cache: "no-store",
    });
    if (!res.ok) return NextResponse.json({ provider: "cloudinary", error: `Cloudinary answered ${res.status}` });
    const u = await res.json();
    const pct = Number(u.credits?.used_percent ?? (u.credits?.limit ? (u.credits.usage / u.credits.limit) * 100 : 0)) || 0;
    return NextResponse.json({
      provider: "cloudinary",
      plan: u.plan || "",
      percent: Math.round(pct * 10) / 10,
      credits: { used: Number(u.credits?.usage) || 0, limit: Number(u.credits?.limit) || 0 },
      storageBytes: Number(u.storage?.usage) || 0,
      bandwidthBytes: Number(u.bandwidth?.usage) || 0,
      images: Number(u.resources) || Number(u.objects?.usage) || 0,
    });
  } catch (e) {
    console.error("storage usage failed", e);
    return NextResponse.json({ provider: "cloudinary", error: "Could not read the storage usage" });
  }
}
