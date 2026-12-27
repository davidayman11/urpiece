"use client";

import { useEffect, useState } from "react";
import ProductCard from "@/components/store/ProductCard";
import SunRow from "@/components/store/sections/SunRow";
import SunHead from "@/components/store/SunHead";
import { useT } from "@/components/store/TextsProvider";
import { spaceClass } from "@/lib/section-space";
import { toCard, type CardProduct } from "@/lib/product-card";
import { useCartStore } from "@/lib/store/cart";
import { getViewed } from "@/lib/recently-viewed";
import type { Product, Variant } from "@prisma/client";
import type { StoreSales } from "@/lib/pricing";

/** "Recommended for you": products like the ones the visitor viewed or put in the cart. */
interface Props { currentProductId?: string; eyebrow?: string; heading?: string; eyebrowColor?: string; headingColor?: string; spacing?: string }

export default function RecommendedForYou({ currentProductId, eyebrow, heading, eyebrowColor, headingColor, spacing = "" }: Props) {
  const t = useT();
  const items = useCartStore((s) => s.items);
  const [products, setProducts] = useState<CardProduct[]>([]);

  const cartKey = [...new Set(items.map((i) => i.productId))].sort().join(",");
  useEffect(() => {
    const ctl = new AbortController();
    fetch("/api/recommendations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ viewed: getViewed(), cart: cartKey ? cartKey.split(",") : [], exclude: currentProductId ? [currentProductId] : [] }),
      signal: ctl.signal,
    })
      .then((r) => (r.ok ? r.json() : { products: [] }))
      .then((d: { products?: (Product & { variants: Variant[] })[]; sales?: StoreSales }) => setProducts((d.products ?? []).map((p) => toCard(p, d.sales ?? { own: true, percent: 0 }))))
      .catch(() => {});
    return () => ctl.abort();
  }, [cartKey, currentProductId]);

  if (products.length === 0) return null;
  return (
    <section className={spaceClass({ spacing })}>
      <SunRow
        head={<SunHead content={{ eyebrowColor: eyebrowColor || "", headingColor: headingColor || "" }} eyebrow={eyebrow || t("reco.subtitle")} heading={heading || t("reco.title")} />}
      >
        {products.map((p) => <div key={p.id} data-ray><ProductCard product={p} /></div>)}
      </SunRow>
    </section>
  );
}
