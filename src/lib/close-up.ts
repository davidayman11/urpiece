import imageLoader from "@/lib/image-loader";

/** For small round photos: Cloudinary finds the jewellery in the photo and crops close around it. */
export function closeUp({ src, width }: { src: string; width: number }): string {
  const m = src.match(/^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(.+)$/);
  return m ? `${m[1]}c_auto,g_auto,w_${width},h_${width},q_auto,f_auto/${m[2]}` : imageLoader({ src, width });
}
