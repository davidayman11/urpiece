'use client'

/**
 * Image loader for next/image. Photos on Cloudinary are resized by Cloudinary itself (free, fast, automatic WebP/AVIF),
 * so they no longer go through Vercel's image optimizer, which has a small free monthly limit.
 * Everything else (Unsplash, old links, local files) is used as it is.
 */
export default function imageLoader({ src, width, quality }: { src: string; width: number; quality?: number }): string {
  const m = src.match(/^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(.+)$/);
  if (m) {
    // c_limit: never enlarge; q_auto + f_auto: smallest good-looking file for each browser
    return `${m[1]}c_limit,w_${width},q_${quality && quality !== 75 ? quality : "auto"},f_auto/${m[2]}`;
  }
  if (src.startsWith("https://images.unsplash.com/")) {
    return `${src}${src.includes("?") ? "&" : "?"}w=${width}&q=${quality || 75}&auto=format`;
  }
  return src;
}
