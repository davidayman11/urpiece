"use client";

import Image, { getImageProps } from "next/image";
import imageLoader from "@/lib/image-loader";

/**
 * The first photo of the home page. It is asked for at the shop's own address (/photo/… is passed on to Cloudinary,
 * see next.config.ts), so a phone does not have to open a second connection before it can show it.
 * full = it fills the whole banner, behind the words. phoneSrc = a taller picture for narrow screens.
 */
export default function HeroPhoto({ src, phoneSrc, alt, cloud, full }: { src: string; phoneSrc?: string; alt: string; cloud?: string; full?: boolean }) {
  const home = cloud ? `https://res.cloudinary.com/${cloud}/image/upload/` : "";
  const loaderOf = (s: string) => (home && s.startsWith(home) ? ({ width }: { width: number }) => `/photo/c_limit,w_${width},q_auto,f_webp/${s.slice(home.length)}` : imageLoader);
  // a wide picture that fills a tall phone is shown much wider than the screen
  const sizes = full ? (phoneSrc ? "100vw" : "(min-width: 820px) 100vw, 160vw") : "(min-width: 820px) 54vw, 100vw";
  if (phoneSrc) {
    const wide = getImageProps({ src, alt, fill: true, sizes, loader: loaderOf(src) }).props;
    const tall = getImageProps({ src: phoneSrc, alt, fill: true, sizes, loader: loaderOf(phoneSrc), loading: "eager", fetchPriority: "high", className: "object-cover" }).props;
    return (
      <picture>
        <source media="(min-width: 820px)" srcSet={wide.srcSet} sizes={sizes} />
        <img {...tall} alt={alt} />
      </picture>
    );
  }
  return <Image src={src} alt={alt} fill preload fetchPriority="high" sizes={sizes} className="object-cover" loader={loaderOf(src)} />;
}
