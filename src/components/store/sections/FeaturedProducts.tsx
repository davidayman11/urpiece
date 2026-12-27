import RichText from "@/components/RichText";
import { fieldSizeStyle } from "@/lib/rich";
import Link from "next/link";
import { getLang } from "@/lib/lang-server";
import { cx } from "@/lib/localize";
import ProductCard from "@/components/store/ProductCard";
import { toCard } from "@/lib/product-card";
import { getStoreSales } from "@/lib/store-sale";
import SunRow from "@/components/store/sections/SunRow";
import { spaceClass } from "@/lib/section-space";
import SunHead from "@/components/store/SunHead";
import type { Product, Variant, Category } from "@prisma/client";

interface Props {
  products: (Product & { variants: Variant[]; category: Category | null })[];
  content?: Record<string, string>;
}

export default async function FeaturedProducts({ products, content = {} }: Props) {
  const [lang, sales] = await Promise.all([getLang(), getStoreSales()]);
  const eyebrow = cx(content, "eyebrow", lang) || "Curated For You";
  const heading = cx(content, "heading", lang) || "Featured Pieces";
  const linkText = cx(content, "linkText", lang) || "View All";

  return (
    <section data-font-area="featured" className={spaceClass(content)}>
      <SunRow
        layout="grid"
        head={<SunHead content={content} eyebrow={eyebrow} heading={heading} />}
        more={linkText ? <Link href="/shop" className="ray-link"><RichText text={linkText} style={fieldSizeStyle(content, "linkText")} /></Link> : undefined}
      >
        {products.map((p) => <div key={p.id} data-ray><ProductCard product={toCard(p, sales)} /></div>)}
      </SunRow>
    </section>
  );
}
