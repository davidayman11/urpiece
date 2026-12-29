"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import { formatPrice } from "@/lib/utils";
import { bundlePrice } from "@/lib/bundles";
import { isKindOf, kindsOf, onlyType, poolFacts, type GlowStock } from "@/lib/glow/match";
import { GLOW_KINDS, PIECE_COUNTS, type GlowKind, type GlowPool, type GlowSettings, type Metal, type PieceCount } from "@/lib/glow/settings";
import type { AdminGlowBundle, AdminGlowProduct } from "@/lib/glow/server";

const METALS: { value: Metal; label: string }[] = [{ value: "gold", label: "Gold" }, { value: "silver", label: "Silver" }, { value: "mixed", label: "Mixed / other" }];
const KINDS: Record<GlowKind, string> = { necklace: "Necklace", bracelet: "Bracelet", ring: "Rings", other: "Others" };
const nameOf = (m: Metal) => METALS.find((x) => x.value === m)!.label;
const pieces = (n: number) => `${n} Piece${n === 1 ? "" : "s"}`;
const inStock = (p: AdminGlowProduct) => p.variants.some((v) => v.stock > 0);
const priceOf = (p: AdminGlowProduct) => { const xs = p.variants.map((v) => v.price); return xs.length ? Math.min(...xs) : 0; };

const Photo = ({ src }: { src?: string }) => <span className="relative w-10 h-12 shrink-0 bg-gray-100 overflow-hidden rounded-sm">{src && <Image src={src} alt="" fill sizes="40px" className="object-cover" />}</span>;

/** Which products and bundles may come up for 1, 2 and 3 pieces, and the colour of each product */
export default function GlowPools({ form, onChange, products, bundles, categories }: { form: GlowSettings; onChange: (v: Partial<GlowSettings>) => void; products: AdminGlowProduct[]; bundles: AdminGlowBundle[]; categories: { id: string; name: string; nameAr: string | null }[] }) {
  const [n, setN] = useState<PieceCount>(1);
  const [search, setSearch] = useState("");
  const [group, setGroup] = useState("");
  const [only, setOnly] = useState<"" | "on" | "color">("");
  const [making, setMaking] = useState<string[] | null>(null); // the combination that is being put together

  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const stock: GlowStock = useMemo(() => ({
    // the prices a match has: without the whole-store sale while the store's discounts don't count for matches
    products: form.offers ? byId : new Map(products.map((p) => [p.id, { ...p, variants: p.variants.map((v) => ({ ...v, price: p.plain[v.id] })) }])),
    bundles: new Map(bundles.map((b) => [b.id, b])), colors: form.colors, kinds: kindsOf(categories, form.kinds),
  }), [byId, products, bundles, categories, form.offers, form.colors, form.kinds]);
  const pool = form.pools[n];
  const inUse = categories.filter((c) => products.some((p) => p.groups.includes(c.id)));
  const types = GLOW_KINDS.map((k) => ({ k, left: poolFacts(onlyType(form.pools[1], k, stock), 1, "all", stock).count, any: form.pools[1].products.some((id) => { const p = byId.get(id); return p && isKindOf(p.groups, k, stock.kinds); }) || onlyType(form.pools[1], k, stock).bundles.length > 0 }));
  const asked = types.filter((x) => x.any);
  const setPool = (v: Partial<GlowPool>) => onChange({ pools: { ...form.pools, [n]: { ...pool, ...v } } });
  const flip = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

  /** every option has its colour in its own name: there is nothing to choose */
  const said = (p: AdminGlowProduct) => p.variants.length > 0 && p.variants.every((v) => v.own);
  const unknown = (p: AdminGlowProduct) => !p.auto && !form.colors[p.id] && !said(p);
  const setColor = (ids: string[], m: Metal | "") => {
    const colors = { ...form.colors };
    for (const id of ids) if (m) colors[id] = m; else delete colors[id];
    onChange({ colors });
  };

  const used = new Set([...pool.products, ...pool.sets.flat()]);
  const words = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const shown = products.filter((p) => words.every((w) => p.name.toLowerCase().includes(w)) && (!group || p.group === group) && (only !== "on" || pool.products.includes(p.id)) && (only !== "color" || unknown(p)));
  const groups = [...new Set(products.map((p) => p.group).filter(Boolean))].sort();
  const noColor = [...used].filter((id) => { const p = byId.get(id); return p && unknown(p); }).length;
  const gone = [...used].filter((id) => !byId.has(id)).length + pool.bundles.filter((id) => !stock.bundles.has(id)).length;
  const ready = bundles.filter((b) => b.items.length === n);
  const shownNoColor = shown.filter(unknown);
  const isOn = (id: string) => (making ? making.includes(id) : pool.products.includes(id));
  const tick = (id: string) => {
    if (!making) return setPool({ products: flip(pool.products, id) });
    if (making.includes(id) || making.length < n) setMaking(flip(making, id));
  };
  const twin = making && pool.sets.some((s) => [...s].sort().join() === [...making].sort().join());

  return (
    <div className="space-y-5">
      <div role="tablist" className="flex gap-2 flex-wrap">
        {PIECE_COUNTS.map((x) => {
          const p = form.pools[x];
          const size = p.products.length + p.sets.length + p.bundles.length;
          return (
            <button key={x} type="button" role="tab" aria-selected={x === n} onClick={() => { setN(x); setMaking(null); }} className={`px-4 py-2 rounded text-sm border ${x === n ? "bg-[#A8975E] border-[#A8975E] text-white" : "bg-white border-gray-200 text-gray-700 hover:bg-gray-50"}`}>
              {pieces(x)} <span className={x === n ? "text-white/85" : "text-gray-400"}>({size})</span>
            </button>
          );
        })}
      </div>

      <div className="rounded border border-gray-100 bg-[#F7F5F0] px-4 py-3 text-sm text-gray-700">
        <p className="text-xs text-gray-500 mb-1">What customers can get now for {pieces(n)}</p>
        <ul className="space-y-0.5">
          {(["gold", "silver", "all"] as const).map((c) => {
            const f = poolFacts(pool, n, c, stock);
            return (
              <li key={c} className={f.count < form.choices ? "text-amber-700" : ""}>
                {c === "all" ? "All colors" : nameOf(c)}: {f.count === 0 || f.low === null ? "nothing yet" : `${f.count.toLocaleString("en")} different match${f.count === 1 ? "" : "es"}, from ${formatPrice(f.low)}`}
              </li>
            );
          })}
        </ul>
        {pool.products.length + pool.sets.length + pool.bundles.length === 0 && <p className="mt-1 text-xs text-gray-500">This pool is empty, so &quot;{pieces(n)}&quot; is not shown to customers.</p>}
        {noColor > 0 && <p className="mt-1 text-xs text-amber-700">{noColor === 1 ? "1 product here has" : `${noColor} products here have`} no color yet, so {noColor === 1 ? "it comes" : "they come"} up only when the customer chooses &quot;All&quot;. <button type="button" className="underline" onClick={() => setOnly("color")}>Show products without a color</button></p>}
        {gone > 0 && <p className="mt-1 text-xs text-gray-500">{gone} of your choices {gone === 1 ? "is" : "are"} hidden or deleted in the store, so {gone === 1 ? "it does" : "they do"} not come up.</p>}
      </div>

      {n === 1 && (
        <div>
          <h3 className="text-sm font-medium text-gray-800">Type of piece</h3>
          <p className="text-xs text-gray-500 mt-0.5">
            With &quot;1 Piece&quot; the customer also chooses what they want: Necklace, Bracelet, Rings, All or Others. A type shows only when this pool has products of it.
          </p>
          <p className={`mt-1 text-sm ${asked.length > 1 ? "text-gray-700" : "text-amber-700"}`}>
            {asked.length > 1
              ? `In this pool now: ${asked.map((x) => `${KINDS[x.k]} ${x.left}`).join(", ")} in stock.`
              : asked.length === 1 ? `This pool has only one type now (${KINDS[asked[0].k]}), so customers are not asked. Select products of another type below.` : "Select products below first."}
          </p>
          <details className="mt-2">
            <summary className="cursor-pointer text-xs text-gray-600 underline">Choose which type each category is</summary>
            <ul className="mt-2 grid sm:grid-cols-2 gap-x-6 gap-y-2">
              {inUse.map((c) => (
                <li key={c.id}>
                  <label className="flex items-center justify-between gap-3 text-sm text-gray-800">
                    <span className="min-w-0">{c.name}</span>
                    <select value={stock.kinds[c.id]} onChange={(e) => onChange({ kinds: { ...form.kinds, [c.id]: e.target.value as GlowKind } })} className="w-32 shrink-0 border border-gray-200 rounded px-2 py-1.5 text-xs bg-white">
                      {GLOW_KINDS.map((k) => <option key={k} value={k}>{KINDS[k]}</option>)}
                    </select>
                  </label>
                </li>
              ))}
            </ul>
          </details>
        </div>
      )}

      {n > 1 && (
        <div>
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-medium text-gray-800">Your own combinations</h3>
            {!making && <button type="button" onClick={() => { setMaking([]); setOnly(""); }} className="text-xs bg-[#A8975E] text-white px-3 py-2 rounded hover:bg-[#8A7A4A] shrink-0">+ Make a combination</button>}
          </div>
          <p className="text-xs text-gray-500 mt-0.5">Only if you want {n} separate products to come up together. Each combination is 1 match.</p>
          {making && (
            <div className="mt-3 rounded border border-[#A8975E] p-3">
              <p className="text-sm text-gray-800">Tick {n} products in the list below ({making.length} of {n}).</p>
              <div className="mt-2 flex flex-wrap gap-3">
                {making.map((id) => <span key={id} className="flex items-center gap-2 text-sm text-gray-700"><Photo src={byId.get(id)?.image} />{byId.get(id)?.name}</span>)}
              </div>
              {twin && <p className="mt-2 text-xs text-amber-700">You already have this combination.</p>}
              <div className="mt-3 flex gap-3">
                <button type="button" disabled={making.length !== n || !!twin} onClick={() => { setPool({ sets: [...pool.sets, making] }); setMaking(null); }} className="px-4 py-2 text-sm bg-[#A8975E] text-white rounded hover:bg-[#8A7A4A] disabled:opacity-50">Add combination</button>
                <button type="button" onClick={() => setMaking(null)} className="px-4 py-2 text-sm text-gray-600 border border-gray-200 rounded hover:bg-gray-50">Cancel</button>
              </div>
            </div>
          )}
          <ul className="mt-2 divide-y divide-gray-50">
            {pool.sets.map((set) => {
              const ps = set.map((id) => byId.get(id));
              const missing = ps.find((p) => !p || !inStock(p));
              return (
                <li key={set.join()} className="flex items-center gap-3 py-2">
                  <span className="flex gap-1">{ps.map((p, i) => <Photo key={set[i]} src={p?.image} />)}</span>
                  <span className="flex-1 min-w-0 text-sm text-gray-800">
                    {ps.map((p) => p?.name ?? "(hidden product)").join(" + ")}
                    <span className="block text-xs text-gray-500">{missing !== undefined || ps.includes(undefined) ? <span className="text-amber-700">Not shown: one of the pieces is out of stock or hidden</span> : `From ${formatPrice(ps.reduce((s, p) => s + (p ? Math.min(...p.variants.filter((v) => v.stock > 0).map((v) => v.price)) : 0), 0))}`}</span>
                  </span>
                  <button type="button" onClick={() => setPool({ sets: pool.sets.filter((s) => s !== set) })} className="text-xs text-red-500 hover:underline">Remove</button>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {ready.length > 0 && (
        <div>
          <h3 className="text-sm font-medium text-gray-800">Your bundles with {pieces(n).toLowerCase()}</h3>
          <p className="text-xs text-gray-500 mt-0.5">Each bundle you select is 1 match, with its own price.</p>
          <ul className="mt-2 divide-y divide-gray-50 border border-gray-200 rounded">
            {ready.map((b) => {
              const on = pool.bundles.includes(b.id);
              const list = b.items.reduce((s, it) => { const vs = byId.get(it.productId)?.variants.filter((v) => !it.variantId || v.id === it.variantId) ?? []; return s + (vs.length ? Math.min(...vs.map((v) => v.list)) : 0); }, 0);
              return (
                <li key={b.id}>
                  <label className={`flex items-center gap-3 px-3 py-2 cursor-pointer ${on ? "bg-[#A8975E]/10" : "hover:bg-gray-50"}`}>
                    <input type="checkbox" checked={on} onChange={() => setPool({ bundles: flip(pool.bundles, b.id) })} />
                    <Photo src={b.image} />
                    <span className="min-w-0 text-sm text-gray-800">{b.name}<span className="block text-xs text-gray-500">From {formatPrice(bundlePrice(b.priceType, b.priceValue, list))}</span></span>
                  </label>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <div>
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="text-sm font-medium text-gray-800">{making ? "Choose the pieces of the combination" : "Products"}</h3>
          {!making && <span className="text-xs text-gray-600 shrink-0">{pool.products.length} selected</span>}
        </div>
        {!making && <p className="text-xs text-gray-500 mt-0.5">Each product you select is 1 match.{n > 1 && ` Select products that already have ${n} pieces in them, like your sets. The site never joins products by itself.`}</p>}
        <div className="mt-2 flex flex-wrap gap-2">
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by product name" aria-label="Search by product name" className="flex-1 min-w-44 border border-gray-200 rounded px-3 py-2 text-sm" />
          <select value={group} onChange={(e) => setGroup(e.target.value)} aria-label="Category" className="border border-gray-200 rounded px-3 py-2 text-sm bg-white">
            <option value="">All categories</option>
            {groups.map((g) => <option key={g} value={g}>{g}</option>)}
          </select>
          <select value={only} onChange={(e) => setOnly(e.target.value as typeof only)} aria-label="Show" className="border border-gray-200 rounded px-3 py-2 text-sm bg-white">
            <option value="">Every product</option>
            {!making && <option value="on">Selected only</option>}
            <option value="color">Without a color</option>
          </select>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-600 min-h-6">
          {!making && shown.length > 0 && <>
            <button type="button" className="underline" onClick={() => setPool({ products: [...new Set([...pool.products, ...shown.map((p) => p.id)])] })}>Select these {shown.length}</button>
            <button type="button" className="underline" onClick={() => setPool({ products: pool.products.filter((id) => !shown.some((p) => p.id === id)) })}>Unselect them</button>
          </>}
          {shownNoColor.length > 0 && <span>Color of the {shownNoColor.length} without one: {METALS.map((m) => <button key={m.value} type="button" className="underline ms-2" onClick={() => setColor(shownNoColor.map((p) => p.id), m.value)}>{m.label}</button>)}</span>}
        </div>
        <ul className="mt-1 max-h-[30rem] overflow-y-auto border border-gray-200 rounded divide-y divide-gray-50">
          {shown.map((p) => {
            const on = isOn(p.id);
            return (
              <li key={p.id} className={`flex items-center gap-2 pe-3 ${on ? "bg-[#A8975E]/10" : "hover:bg-gray-50"}`}>
                <label className="flex flex-1 min-w-0 items-center gap-3 ps-3 py-2 cursor-pointer">
                  <input type="checkbox" checked={on} disabled={!!making && !on && making.length >= n} onChange={() => tick(p.id)} />
                  <Photo src={p.image} />
                  <span className="min-w-0">
                    <span className="block text-sm text-gray-800 leading-tight">{p.name}</span>
                    <span className="block text-xs text-gray-500">{formatPrice(priceOf(p))}{p.group && ` · ${p.group}`}{!inStock(p) && <span className="text-amber-700"> · out of stock</span>}</span>
                  </span>
                </label>
                {said(p) ? (
                  <span className="w-32 shrink-0 text-xs text-gray-600">{[...new Set(p.variants.map((v) => nameOf(v.own!)))].join(", ")}</span>
                ) : (
                  <select value={form.colors[p.id] ?? ""} onChange={(e) => setColor([p.id], e.target.value as Metal | "")} aria-label={`Color of ${p.name}`} className={`w-32 shrink-0 border rounded px-2 py-1.5 text-xs bg-white ${unknown(p) && on ? "border-amber-500 text-amber-800" : "border-gray-200 text-gray-700"}`}>
                    <option value="">{p.auto ? `${nameOf(p.auto)} (found)` : "Color not set"}</option>
                    {METALS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
                  </select>
                )}
              </li>
            );
          })}
          {shown.length === 0 && <li className="px-3 py-6 text-sm text-gray-400 text-center">No product like this.</li>}
        </ul>
        <p className="mt-2 text-xs text-gray-500">The color comes from the words gold and silver in the product&apos;s options, name and description. Choose it yourself where that is missing or wrong. A color counts for all three pools.</p>
      </div>
    </div>
  );
}
