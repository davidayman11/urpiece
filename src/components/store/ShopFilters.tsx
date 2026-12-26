"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Mark from "@/components/store/Mark";
import { useT, Txt } from "@/components/store/TextsProvider";

interface Props {
  categories: { id: string; slug: string; name: string; count: number }[];
  total: number;
  selected?: string;
  sort?: string;
  q?: string;
}

/** Category links in one line. The ray over each name is as tall as the number of pieces behind it. */
export default function ShopFilters({ categories, total, selected, sort, q }: Props) {
  const t = useT();
  const router = useRouter();
  const strip = useRef<HTMLDivElement>(null);
  const [sweeps, setSweeps] = useState(0);
  const sweep = () => setSweeps((n) => n + 1);

  const href = (next: { category?: string; sort?: string }) => {
    const p = new URLSearchParams();
    if (next.category) p.set("category", next.category);
    if (q) p.set("q", q);
    if (next.sort && next.sort !== "newest") p.set("sort", next.sort);
    const s = p.toString();
    return s ? `/shop?${s}` : "/shop";
  };

  // keep the chosen category in sight on a phone
  useEffect(() => {
    const el = strip.current, on = el?.querySelector<HTMLElement>("[aria-current]");
    if (!el || !on) return;
    const a = el.getBoundingClientRect(), b = on.getBoundingClientRect();
    el.scrollBy({ left: b.left + b.width / 2 - (a.left + a.width / 2) });
  }, [selected]);

  const most = Math.max(1, ...categories.map((c) => c.count));
  const tall = (n: number) => `${Math.max(0.07, n / most) * 100}%`;
  const items = [{ id: "all", slug: "", name: null, count: total }, ...categories];

  return (
    <div className="filters">
      {sweeps > 0 && <span key={sweeps} className="sweep" aria-hidden="true" />}
      <div className="relative max-w-7xl mx-auto md:px-[1.35rem]">
        <div ref={strip} className="filter-strip">
          {items.map((c) => {
            const on = (selected || "") === c.slug;
            return (
              <Link key={c.id} href={href({ category: c.slug || undefined, sort })} onClick={() => { if (!on) sweep(); }} aria-current={on ? "true" : undefined} className="filter">
                <span className="filter-ray" aria-hidden="true">{c.slug ? <i style={{ height: tall(c.count) }} /> : <Mark />}</span>
                <span><bdi>{c.name ?? <Txt k="shop.filters.all" />}</bdi><small>{c.count}</small></span>
              </Link>
            );
          })}
        </div>
        <label className="filter-sort">
          <span className="text-[var(--muted-ink)] me-2">{t("shop.filters.sortLabel")}</span>
          <select value={sort || "newest"} onChange={(e) => { sweep(); router.push(href({ category: selected, sort: e.target.value })); }}>
            <option value="newest">{t("shop.filters.sortNewest")}</option>
            <option value="price-asc">{t("shop.filters.sortPriceAsc")}</option>
            <option value="price-desc">{t("shop.filters.sortPriceDesc")}</option>
          </select>
          <svg width="10" height="6" viewBox="0 0 10 6" fill="none" aria-hidden="true"><path d="M1 1l4 4 4-4" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" /></svg>
        </label>
      </div>
    </div>
  );
}
