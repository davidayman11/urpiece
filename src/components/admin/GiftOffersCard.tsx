"use client";

import { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { formatPrice } from "@/lib/utils";
import { giftIdsOf, MAX_GIFTS } from "@/lib/gift-options";
import type { DiscountRule } from "@prisma/client";

/** A product (one colour or size of it) that can be given free */
export interface GiftChoice { id: string; label: string; stock: number; price: number; image?: string }

interface GiftForm {
  name: string; nameAr: string; minAmount: string; minItems: string; giftLimit: string; giftIds: string[];
  startsAt: string; endsAt: string; giftWithPromo: boolean; isActive: boolean;
}
const emptyForm = (): GiftForm => ({ name: "", nameAr: "", minAmount: "", minItems: "", giftLimit: "1", giftIds: [], startsAt: "", endsAt: "", giftWithPromo: true, isActive: true });

const field = "w-full border border-gray-200 rounded px-3 py-2 text-sm";
const label = "text-xs text-gray-500 mb-1 block";
const plural = (n: number) => `${n} free gift${n === 1 ? "" : "s"}`;

/** Discounts: "Free gift with purchase" — spend X, choose Y free gifts from a list of products. */
export default function GiftOffersCard({ offers, products, toLocal, Toggle, onToggle, onDelete }: {
  offers: DiscountRule[]; products: GiftChoice[]; toLocal: (d?: Date | string | null) => string;
  Toggle: React.ComponentType<{ on: boolean; onChange: (v: boolean) => void }>;
  onToggle: (r: DiscountRule) => void; onDelete: (r: DiscountRule) => void;
}) {
  const router = useRouter();
  const [form, setForm] = useState<GiftForm | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const byId = (id: string) => products.find((p) => p.id === id);
  const set = (v: Partial<GiftForm>) => setForm((f) => (f ? { ...f, ...v } : f));

  const open = (r?: DiscountRule) => {
    setEditId(r?.id ?? null);
    setSearch("");
    setForm(r ? {
      name: r.name, nameAr: r.nameAr || "", minAmount: r.minAmount ? String(r.minAmount) : "", minItems: r.minItems ? String(r.minItems) : "",
      giftLimit: String(r.giftLimit || 1), giftIds: giftIdsOf(r.giftVariantId), startsAt: toLocal(r.startsAt), endsAt: toLocal(r.endsAt),
      giftWithPromo: r.giftWithPromo !== false, isActive: r.isActive,
    } : emptyForm());
  };

  const save = async () => {
    if (!form) return;
    setSaving(true);
    const res = await fetch(editId ? `/api/admin/discount-rules/${editId}` : "/api/admin/discount-rules", {
      method: editId ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form, type: "GIFT", giftVariantId: form.giftIds.join(","),
        startsAt: form.startsAt ? new Date(form.startsAt).toISOString() : null,
        endsAt: form.endsAt ? new Date(form.endsAt).toISOString() : null,
      }),
    });
    setSaving(false);
    if (res.ok) { setForm(null); router.refresh(); }
    else { const d = await res.json().catch(() => ({})); alert(d.error || "Save failed"); }
  };

  const words = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
  // only what is in stock can be picked; chosen products that sold out are listed below so they can be removed
  const shown = products.filter((p) => p.stock > 0 && words.every((w) => p.label.toLowerCase().includes(w)));
  const soldOut = (form?.giftIds ?? []).filter((id) => !((byId(id)?.stock ?? 0) > 0));
  const limit = Math.max(1, Math.floor(Number(form?.giftLimit) || 1));
  const full = (form?.giftIds.length ?? 0) >= MAX_GIFTS;
  const flip = (id: string) => setForm((f) => (f ? { ...f, giftIds: f.giftIds.includes(id) ? f.giftIds.filter((x) => x !== id) : [...f.giftIds, id] } : f));

  return (
    <div className="bg-white rounded-lg p-5 border border-gray-100 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-medium text-gray-700 text-sm">🎁 Free gift with purchase</h2>
          <p className="text-xs text-gray-400 mt-1">
            Customers who spend enough choose their free gift in the cart, from the products you pick. Below the amount, the cart shows how much is left.
          </p>
        </div>
        <button onClick={() => open()} className="text-xs bg-[#A8975E] text-white px-3 py-2 rounded hover:bg-[#8A7A4A] shrink-0">+ Add gift offer</button>
      </div>

      {offers.length === 0 && <p className="text-sm text-gray-400 py-4 text-center">No gift offer yet.</p>}
      {offers.map((r) => {
        const ids = giftIdsOf(r.giftVariantId);
        const names = ids.map((id) => byId(id)?.label || "(product no longer available)");
        const left = ids.filter((id) => (byId(id)?.stock ?? 0) > 0).length;
        return (
          <div key={r.id} className="flex items-center justify-between gap-3 border-t border-gray-50 pt-3">
            <div className="min-w-0">
              <p className="text-sm font-medium text-gray-800">{r.name}</p>
              <p className="text-xs text-gray-500">
                {[
                  r.minAmount > 0 && `Spend ${formatPrice(r.minAmount)}`,
                  r.minItems > 0 && `${r.minItems}+ products`,
                  ids.length <= r.giftLimit ? `${plural(ids.length)}, added by itself` : `choose ${plural(r.giftLimit)} from ${ids.length} products`,
                  !r.giftWithPromo && "not with promo codes",
                  (r.startsAt || r.endsAt) && `${r.startsAt ? new Date(r.startsAt).toLocaleDateString() : "now"} → ${r.endsAt ? new Date(r.endsAt).toLocaleDateString() : "no end"}`,
                ].filter(Boolean).join(" · ")}
              </p>
              <p className="text-xs text-gray-400 mt-0.5">{names.slice(0, 4).join(", ")}{names.length > 4 ? ` and ${names.length - 4} more` : ""}</p>
              {r.isActive && left === 0 && <p className="text-xs text-amber-700 mt-0.5">Every gift is out of stock, so customers don&apos;t see this offer.</p>}
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <Toggle on={r.isActive} onChange={() => onToggle(r)} />
              <button onClick={() => open(r)} className="text-xs text-[#A8975E] hover:underline">Edit</button>
              <button onClick={() => onDelete(r)} className="text-xs text-red-500 hover:underline">Delete</button>
            </div>
          </div>
        );
      })}

      {form && (
        <div className="fixed inset-0 z-50 flex items-start justify-center p-4 bg-black/40 overflow-y-auto">
          <div className="bg-white rounded-lg w-full max-w-lg my-8 shadow-xl">
            <div className="flex items-center justify-between p-5 border-b">
              <h2 className="text-lg font-semibold">{editId ? "Edit gift offer" : "Add gift offer"}</h2>
              <button onClick={() => setForm(null)} aria-label="Close" className="text-gray-400 hover:text-gray-600 text-xl">×</button>
            </div>
            <div className="p-5 space-y-4">
              <div className="flex items-center justify-between gap-4">
                <span className="text-sm text-gray-800">Offer is {form.isActive ? "on" : "off"}</span>
                <Toggle on={form.isActive} onChange={(isActive) => set({ isActive })} />
              </div>
              <div>
                <label className={label} htmlFor="gift-name">Offer title (shown in the cart)</label>
                <input id="gift-name" value={form.name} onChange={(e) => set({ name: e.target.value })} placeholder="Spend 600 EGP and pick 1 free piece!" className={field} />
              </div>
              <div>
                <label className={label} htmlFor="gift-name-ar">Offer title (Arabic)</label>
                <input id="gift-name-ar" dir="rtl" value={form.nameAr} onChange={(e) => set({ nameAr: e.target.value })} placeholder="بالعربية (optional)" className={field} />
              </div>
              <div className="grid grid-cols-2 gap-3 items-end">
                <div>
                  <label className={label} htmlFor="gift-min">Cart total needed (EGP)</label>
                  <input id="gift-min" type="number" min="0" value={form.minAmount} onChange={(e) => set({ minAmount: e.target.value })} placeholder="600" className={field} />
                </div>
                <div>
                  <label className={label} htmlFor="gift-limit">Free gifts the customer can choose</label>
                  <input id="gift-limit" type="number" min="1" max="10" value={form.giftLimit} onChange={(e) => set({ giftLimit: e.target.value })} className={field} />
                </div>
                <div>
                  <label className={label} htmlFor="gift-items">Number of products needed (optional)</label>
                  <input id="gift-items" type="number" min="0" value={form.minItems} onChange={(e) => set({ minItems: e.target.value })} placeholder="0 = any number" className={field} />
                </div>
              </div>
              <p className="text-[11px] text-gray-400 -mt-2">The total counts the products only: not the shipping, the gift boxes or the free gift.</p>

              <div>
                <div className="flex items-baseline justify-between gap-3 mb-1">
                  <label className="text-xs text-gray-500" htmlFor="gift-search">Products customers can choose from (in stock)</label>
                  <span className="text-xs text-gray-700 shrink-0">{form.giftIds.length} selected</span>
                </div>
                <input id="gift-search" type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by product name" className={`${field} rounded-b-none`} />
                <ul className="max-h-64 overflow-y-auto border border-t-0 border-gray-200 rounded-b divide-y divide-gray-50">
                  {shown.map((p) => {
                    const on = form.giftIds.includes(p.id);
                    return (
                      <li key={p.id}>
                        <label className={`flex items-center gap-3 px-3 py-2 cursor-pointer ${on ? "bg-[#A8975E]/10" : "hover:bg-gray-50"} ${full && !on ? "opacity-50" : ""}`}>
                          <input type="checkbox" checked={on} disabled={full && !on} onChange={() => flip(p.id)} />
                          <span className="relative w-9 h-11 shrink-0 bg-gray-100 overflow-hidden rounded-sm">{p.image && <Image src={p.image} alt="" fill sizes="36px" className="object-cover" />}</span>
                          <span className="min-w-0">
                            <span className="block text-sm text-gray-800 leading-tight">{p.label}</span>
                            <span className="block text-xs text-gray-500">{formatPrice(p.price)} · stock {p.stock}</span>
                          </span>
                        </label>
                      </li>
                    );
                  })}
                  {shown.length === 0 && <li className="px-3 py-4 text-sm text-gray-400 text-center">No product in stock with this name.</li>}
                </ul>
                {soldOut.map((id) => (
                  <p key={id} className="mt-1.5 flex items-center justify-between gap-3 text-xs text-amber-700">
                    <span>{byId(id)?.label || "A product that is no longer available"}: {byId(id) ? "out of stock, so it is hidden from customers" : "hidden from customers"}</span>
                    <button type="button" onClick={() => flip(id)} className="text-red-500 hover:underline shrink-0">Remove</button>
                  </p>
                ))}
                {form.giftIds.length > 0 && form.giftIds.length <= limit && (
                  <p className="mt-1.5 text-xs text-gray-600">There is nothing to choose with this list: {form.giftIds.length === 1 ? "this product is" : "these products are"} added to the order by {form.giftIds.length === 1 ? "itself" : "themselves"}. Select more products to give a choice.</p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={label} htmlFor="gift-start">Starts (optional)</label>
                  <input id="gift-start" type="datetime-local" value={form.startsAt} onChange={(e) => set({ startsAt: e.target.value })} className={field} />
                </div>
                <div>
                  <label className={label} htmlFor="gift-end">Ends (optional)</label>
                  <input id="gift-end" type="datetime-local" value={form.endsAt} min={form.startsAt || undefined} onChange={(e) => set({ endsAt: e.target.value })} className={field} />
                </div>
              </div>
              <div className="flex items-start justify-between gap-4">
                <span>
                  <span className="block text-sm text-gray-800">Can be used with a promo code</span>
                  <span className="block text-xs text-gray-500">{form.giftWithPromo ? "The customer keeps the gift when they use a code." : "If the customer uses a code, the gift is taken out and checkout tells them why."}</span>
                </span>
                <Toggle on={form.giftWithPromo} onChange={(giftWithPromo) => set({ giftWithPromo })} />
              </div>
            </div>
            <div className="p-5 border-t flex gap-3 justify-end">
              <button onClick={() => setForm(null)} className="px-4 py-2 text-sm text-gray-600 border border-gray-200 rounded hover:bg-gray-50">Cancel</button>
              <button onClick={save} disabled={saving} className="px-6 py-2 text-sm bg-[#A8975E] text-white rounded hover:bg-[#8A7A4A] disabled:opacity-60">{saving ? "Saving..." : "Save"}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
