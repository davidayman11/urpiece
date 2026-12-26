import { activeSaleValue } from "@/lib/pricing";
import { parseImgs } from "@/lib/product-images";
import type { Product, Variant } from "@prisma/client";

export interface CardVariant { id: string; name: string; nameAr: string | null; price: number; inventory: number; image: string }
/** Only what a product card shows. (Descriptions etc. stay on the server, so a page with 135 cards is much lighter.) */
export interface CardProduct {
  id: string; slug: string; name: string; nameAr: string | null;
  images: string[]; sale: number; saleType: string; variants: CardVariant[];
}

export function toCard(p: Product & { variants: Variant[] }): CardProduct {
  const general = parseImgs(p.images);
  // a product whose photos are all assigned to variants still needs a card picture
  const images = general.length > 0 ? general : [...new Set(p.variants.flatMap((v) => parseImgs(v.images)))];
  return {
    id: p.id, slug: p.slug, name: p.name, nameAr: p.nameAr,
    images: images.slice(0, 2), sale: activeSaleValue(p), saleType: p.saleType,
    variants: p.variants.filter((v) => v.isActive !== false).map((v) => ({ id: v.id, name: v.name, nameAr: v.nameAr, price: v.price, inventory: v.inventory, image: parseImgs(v.images)[0] || "" })),
  };
}
