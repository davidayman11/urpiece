import { prisma } from "@/lib/prisma";
import { getLang } from "@/lib/lang-server";
import { L } from "@/lib/localize";
import { bundleInclude } from "@/lib/bundle-include";
import type { BundleView } from "@/lib/bundles";
import ProductCard from "@/components/store/ProductCard";
import BundleCard from "@/components/store/BundleCard";
import SunRow from "@/components/store/sections/SunRow";
import SunHead from "@/components/store/SunHead";
import CategoryDoor from "@/components/store/CategoryDoor";
import { toCard } from "@/lib/product-card";
import { getStoreSales } from "@/lib/store-sale";
import type { Product, Variant, Category } from "@prisma/client";

const ids = (raw?: string): string[] => {
  try { const v = JSON.parse(raw || "[]"); return Array.isArray(v) ? v.filter((x) => typeof x === "string") : []; } catch { return []; }
};
const inOrder = <T extends { id: string }>(picked: string[], found: T[]) =>
  picked.map((id) => found.find((x) => x.id === id)).filter((x): x is T => !!x);

/** The admin's choice for a list: a normal grid, or a swipeable row (which can also move by itself) */
const rowProps = (layout: string, count: number) => ({
  layout: (layout === "scroll" || layout === "auto" ? "row" : "grid") as "row" | "grid",
  auto: layout === "auto",
  className: layout === "scroll" || layout === "auto" ? "" : count === 2 ? "is-pair" : count === 3 ? "is-three" : "",
});

/** The product / bundle / category lists a Custom Section can contain (picked in Admin > Pages) */
export default async function CustomLists({ content, fields, head }: { content: Record<string, string>; fields: string[]; /** the section's own heading, shown above the first list */ head?: React.ReactNode }) {
  const lang = await getLang();
  const blocks: React.ReactNode[] = [];

  const title = (key: string) => L(lang, content[key], content[`${key}_ar`]);
  // the first list carries the section's heading; the others (or a list with a title of its own) get their own
  const heading = (key: string) => {
    const own = title(key);
    if (blocks.length === 0 && head) return <>{head}{own && <div className="mt-6"><SunHead as="h3" heading={own} content={{}} /></div>}</>;
    return own ? <SunHead as="h3" heading={own} content={{ headingColor: content.textColor || "" }} /> : undefined;
  };

  if (fields.includes("listProducts")) {
    const picked = ids(content.listProducts);
    const found = picked.length
      ? await prisma.product.findMany({ where: { id: { in: picked }, isActive: true }, include: { variants: { where: { isActive: true } }, category: true } })
      : [];
    const products = inOrder(picked, found) as (Product & { variants: Variant[]; category: Category | null })[];
    if (products.length) {
      const sales = await getStoreSales();
      blocks.push(
        <SunRow key="p" {...rowProps(content.listProductsLayout || "grid", products.length)} head={heading("listProductsTitle")}>
          {products.map((p) => <div key={p.id} data-ray><ProductCard product={toCard(p, sales)} /></div>)}
        </SunRow>
      );
    }
  }

  if (fields.includes("listBundles")) {
    const picked = ids(content.listBundles);
    const found = picked.length
      ? ((await prisma.bundle.findMany({ where: { id: { in: picked }, isActive: true }, include: bundleInclude })) as unknown as BundleView[])
      : [];
    const bundles = inOrder(picked, found);
    if (bundles.length) {
      blocks.push(
        <SunRow key="b" {...rowProps(content.listBundlesLayout || "grid", bundles.length)} head={heading("listBundlesTitle")}>
          {bundles.map((b) => <div key={b.id} data-ray><BundleCard bundle={b} wide={bundles.length === 2 && !["scroll", "auto"].includes(content.listBundlesLayout)} /></div>)}
        </SunRow>
      );
    }
  }

  if (fields.includes("listCategories")) {
    const picked = ids(content.listCategories);
    const found = picked.length ? await prisma.category.findMany({ where: { id: { in: picked }, isActive: true } }) : [];
    const cats = inOrder(picked, found);
    if (cats.length) {
      blocks.push(
        <SunRow key="c" {...rowProps(content.listCategoriesLayout || "grid", cats.length)} head={heading("listCategoriesTitle")}>
          {cats.map((c) => <div key={c.id} data-ray><CategoryDoor category={c} lang={lang} /></div>)}
        </SunRow>
      );
    }
  }

  if (blocks.length === 0) return null;
  return <div className="space-y-14">{blocks}</div>;
}
