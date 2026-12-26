import type { Metadata } from "next";
import { stripRich } from "@/lib/rich";

/** A photo cut to the shape WhatsApp, Facebook and Instagram use for link previews. */
export function shareImage(url?: string | null): string | undefined {
  if (!url) return undefined;
  const m = url.match(/^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(.+)$/);
  return m ? `${m[1]}c_fill,g_auto,w_1200,h_630,q_auto,f_jpg/${m[2]}` : url;
}

/** One clean sentence or two for search results. */
export function blurb(text: string, max = 158): string {
  const s = stripRich(text).replace(/\s+/g, " ").trim();
  if (s.length <= max) return s;
  const cut = s.slice(0, max);
  return `${cut.slice(0, Math.max(60, cut.lastIndexOf(" ")))}…`;
}

interface Page { title: string; description: string; path: string; image?: string | null; /** title used exactly as it is, without "| UrPiece" */ exact?: boolean }

/** Title, description, canonical address and link preview of a page. */
export function pageMeta({ title, description, path, image, exact }: Page): Metadata {
  const img = shareImage(image);
  const d = blurb(description);
  return {
    title: exact ? { absolute: title } : title,
    description: d,
    alternates: { canonical: path },
    openGraph: { title, description: d, url: path, siteName: "UrPiece", type: "website", ...(img ? { images: [{ url: img, width: 1200, height: 630 }] } : {}) },
    twitter: { card: img ? "summary_large_image" : "summary", title, description: d, ...(img ? { images: [img] } : {}) },
  };
}
