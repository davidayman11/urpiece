"use client";

import Image from "next/image";
import imageLoader from "@/lib/image-loader";

/**
 * The first photo of the home page. It is asked for at the shop's own address (/photo/… is passed on to Cloudinary,
 * see next.config.ts), so a phone does not have to open a second connection before it can show it.
 */
export default function HeroPhoto({ src, alt, cloud }: { src: string; alt: string; cloud?: string }) {
  const home = cloud ? `https://res.cloudinary.com/${cloud}/image/upload/` : "";
  const own = !!home && src.startsWith(home);
  return (
    <Image
      src={src} alt={alt} fill preload fetchPriority="high" sizes="(min-width: 820px) 54vw, 100vw" className="object-cover"
      loader={own ? ({ width }) => `/photo/c_limit,w_${width},q_auto,f_webp/${src.slice(home.length)}` : imageLoader}
    />
  );
}
