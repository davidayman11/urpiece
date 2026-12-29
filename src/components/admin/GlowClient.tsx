"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import GlowEmails from "@/components/admin/GlowEmails";
import GlowPools from "@/components/admin/GlowPools";
import { MAX_CHOICES, PIECE_COUNTS, poolFilled, type GlowSettings } from "@/lib/glow/settings";
import type { AdminGlowBundle, AdminGlowProduct, GlowPerson } from "@/lib/glow/server";

const field = "w-full border border-gray-200 rounded px-3 py-2 text-sm bg-white";
const small = "text-xs text-gray-500 mb-1 block";

function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} className={`relative w-11 h-6 rounded-full transition-colors shrink-0 ${on ? "bg-[#A8975E]" : "bg-gray-300"}`}>
      <span className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${on ? "translate-x-5" : ""}`} />
    </button>
  );
}

const Card = ({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) => (
  <section className="bg-white rounded-lg p-5 border border-gray-100 space-y-4">
    <div>
      <h2 className="font-medium text-gray-800 text-sm">{title}</h2>
      {hint && <p className="text-xs text-gray-500 mt-1">{hint}</p>}
    </div>
    {children}
  </section>
);

/** A text in English and in Arabic, next to each other */
function Both({ id, label, en, ar, onEn, onAr, max = 300, long }: { id: string; label: string; en: string; ar: string; onEn: (v: string) => void; onAr: (v: string) => void; max?: number; long?: boolean }) {
  const Box = long ? "textarea" : "input";
  return (
    <div className="grid sm:grid-cols-2 gap-3">
      <div><label className={small} htmlFor={id}>{label}</label><Box id={id} value={en} maxLength={max} onChange={(e) => onEn(e.target.value)} className={field} {...(long ? { rows: 2 } : {})} /></div>
      <div><label className={small} htmlFor={`${id}-ar`}>{label} (Arabic)</label><Box id={`${id}-ar`} dir="rtl" value={ar} maxLength={max} onChange={(e) => onAr(e.target.value)} className={field} {...(long ? { rows: 2 } : {})} /></div>
    </div>
  );
}

export default function GlowClient({ settings, people, link, products, bundles, categories }: { settings: GlowSettings; people: GlowPerson[]; /** the address of its own page */ link: string; products: AdminGlowProduct[]; bundles: AdminGlowBundle[]; categories: { id: string; name: string; nameAr: string | null }[] }) {
  const [tab, setTab] = useState<"settings" | "emails">("settings");
  const [form, setForm] = useState(settings);
  const [saved, setSaved] = useState(settings);
  const [limit, setLimit] = useState(String(settings.limit));
  const [percent, setPercent] = useState(String(settings.percent));
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);

  const whole: GlowSettings = { ...form, limit: Number(limit), percent: Number(percent) };
  const dirty = JSON.stringify(whole) !== JSON.stringify(saved);
  const set = (v: Partial<GlowSettings>) => { setForm((f) => ({ ...f, ...v })); setNote(null); };
  const setPack = (v: Partial<GlowSettings["pack"]>) => { setForm((f) => ({ ...f, pack: { ...f.pack, ...v } })); setNote(null); };
  const filled = PIECE_COUNTS.some((n) => poolFilled(form.pools[n]));

  // closing the tab with changes that are not saved asks first
  useEffect(() => {
    if (!dirty) return;
    const stay = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", stay);
    return () => window.removeEventListener("beforeunload", stay);
  }, [dirty]);

  const save = async () => {
    const l = Number(limit), p = Number(percent);
    if (!limit.trim() || !Number.isInteger(l) || l < 1 || l > 20) return setNote({ ok: false, text: "Spins a day must be a whole number from 1 to 20." });
    if (!percent.trim() || !Number.isInteger(p) || p < 0 || p > 90) return setNote({ ok: false, text: "The discount must be a whole number from 0 to 90." });
    setSaving(true);
    try {
      const res = await fetch("/api/admin/glow", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(whole) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) setNote({ ok: false, text: d.error || "Could not save. Please try again." });
      else { setForm(d); setSaved(d); setLimit(String(d.limit)); setPercent(String(d.percent)); setNote({ ok: true, text: d.on ? "Saved. It is on the site now." : "Saved. It is off, so customers don't see it." }); }
    } catch { setNote({ ok: false, text: "Could not save (no connection). Please try again." }); }
    setSaving(false);
  };

  const upload = async (file: File) => {
    setUploading(true);
    const fd = new FormData();
    fd.append("file", file);
    fd.append("folder", "glow");
    try {
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const d = await res.json().catch(() => ({}));
      if (d.url) setPack({ image: d.url });
      else alert(d.error || "Upload failed");
    } catch { alert("Upload failed (network error)"); }
    setUploading(false);
  };

  const copyLink = async () => {
    try { await navigator.clipboard.writeText(link); } catch { return; }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="max-w-4xl space-y-5 pb-24">
      <div>
        <h1 className="text-2xl font-semibold text-gray-800">Spin Your Glow Settings</h1>
        <p className="text-sm text-gray-500 mt-1">Customers enter their email and budget, spin, and get {form.choices === 1 ? "1 match" : `${form.choices} matches`} from the products you choose here.</p>
      </div>

      <div role="tablist" aria-label="Spin Your Glow" className="flex gap-6 border-b border-gray-200">
        {([["settings", "Settings"], ["emails", `Emails (${people.length.toLocaleString("en")})`]] as const).map(([id, text]) => (
          <button key={id} type="button" role="tab" id={`glow-${id}-tab`} aria-selected={tab === id} aria-controls={`glow-${id}`} onClick={() => setTab(id)} className={`-mb-px border-b-2 px-1 py-2.5 text-sm ${tab === id ? "border-[#A8975E] text-gray-900 font-medium" : "border-transparent text-gray-500 hover:text-gray-800"}`}>{text}</button>
        ))}
      </div>

      {tab === "emails" && <div role="tabpanel" id="glow-emails" aria-labelledby="glow-emails-tab"><GlowEmails people={people} /></div>}

      {/* stays on the page while the emails are open, so nothing that was typed is lost */}
      <div role="tabpanel" id="glow-settings" aria-labelledby="glow-settings-tab" hidden={tab !== "settings"} className="space-y-5">

      <section className="bg-white rounded-lg p-5 border border-gray-100 flex items-center justify-between gap-4">
        <div>
          <h2 className="font-medium text-gray-800 text-sm">{form.on ? "On: customers see it" : "Off: customers don't see it"}</h2>
          <p className="text-xs text-gray-500 mt-1">
            {!filled && !form.on ? "Choose products for at least one pool below, then turn it on." : "It goes on the home page under Shop by Category. You can move it or add it to other pages in Pages & Sections."}
          </p>
        </div>
        <Toggle on={form.on} label="Show Spin Your Glow on the site" onChange={(on) => (on && !filled ? setNote({ ok: false, text: "Choose products for at least one pool first." }) : set({ on }))} />
      </section>

      <Card title="Its own page, to share" hint="Anyone who opens this link goes straight to the spin. You can also choose it for buttons and the phone menu in Pages & Sections, as Spin Your Glow page.">
        <div className="flex flex-wrap items-center gap-2">
          <input readOnly value={link} aria-label="Link to the spin" dir="ltr" onFocus={(e) => e.currentTarget.select()} className="basis-full sm:basis-0 grow min-w-0 border border-gray-200 rounded px-3 py-2 text-sm bg-gray-50 text-gray-800" />
          <button type="button" onClick={copyLink} className="grow sm:grow-0 px-4 py-2 text-sm bg-[#A8975E] text-white rounded hover:bg-[#8A7A4A]">{copied ? "Copied ✓" : "Copy link"}</button>
          <a href={link} target="_blank" rel="noopener noreferrer" className="grow sm:grow-0 px-4 py-2 text-sm text-center text-gray-700 border border-gray-200 rounded hover:bg-gray-50">Open</a>
        </div>
        <p className="text-xs text-gray-500">{saved.on ? "To have the spin only on this page, hide its section on the home page in Pages & Sections." : "The spin is off now, so this page says it is closed. Turn it on above and save before you share the link."}</p>
      </Card>

      <Card title="Products for each number of pieces" hint="Only what you choose here can come up. The site then keeps what is in stock, in the customer's color and within the budget.">
        <GlowPools form={form} onChange={set} products={products} bundles={bundles} categories={categories} />
      </Card>

      <section className="bg-white rounded-lg p-5 border border-gray-100 flex items-center justify-between gap-4">
        <div>
          <h2 className="font-medium text-gray-800 text-sm">Active discounts on spin matches: {form.offers ? "on" : "off"}</h2>
          <p className="text-xs text-gray-500 mt-1">
            {form.offers
              ? "The automatic discounts you turn on in Discounts also apply to matches, on top of the \"For Myself\" discount."
              : "Matches get none of the automatic discounts in Discounts (whole-store sale, order discounts, free gifts, buy 2 get 1 free, shipping discounts) and don't count toward them."}
            {" "}A product&apos;s own sale price, free shipping and promo codes always work.
          </p>
        </div>
        <Toggle on={form.offers} label="Active discounts apply to spin matches" onChange={(offers) => set({ offers })} />
      </section>

      <Card title="Texts and limits" hint="The small texts (buttons, questions, messages) are in Site Text, under Spin Your Glow.">
        <Both id="glow-title" label="Title" max={80} en={form.title} ar={form.titleAr} onEn={(title) => set({ title })} onAr={(titleAr) => set({ titleAr })} />
        <Both id="glow-subtitle" label="Subtitle" en={form.subtitle} ar={form.subtitleAr} onEn={(subtitle) => set({ subtitle })} onAr={(subtitleAr) => set({ subtitleAr })} />
        <p className="text-xs text-gray-500 !mt-1">{"{n}"} in the subtitle becomes the number of matches you choose here.</p>
        <Both id="glow-celebrate" label="Message after adding to the cart" en={form.celebrate} ar={form.celebrateAr} onEn={(celebrate) => set({ celebrate })} onAr={(celebrateAr) => set({ celebrateAr })} />
        <div className="grid sm:grid-cols-3 gap-3">
          <div>
            <label className={small} htmlFor="glow-choices">Matches in each spin</label>
            <select id="glow-choices" value={form.choices} onChange={(e) => set({ choices: Number(e.target.value) })} className={field}>
              {Array.from({ length: MAX_CHOICES }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
            </select>
            <p className="text-xs text-gray-500 mt-1">Fewer show when not enough products fit.</p>
          </div>
          <div>
            <label className={small} htmlFor="glow-limit">Spins a day for each email</label>
            <input id="glow-limit" type="number" min={1} max={20} step={1} value={limit} onChange={(e) => { setLimit(e.target.value); setNote(null); }} className={field} />
            <p className="text-xs text-gray-500 mt-1">New spins every day at midnight, Egypt time.</p>
          </div>
          <div>
            <label className={small} htmlFor="glow-percent">&quot;For Myself&quot; discount (%)</label>
            <input id="glow-percent" type="number" min={0} max={90} step={1} value={percent} onChange={(e) => { setPercent(e.target.value); setNote(null); }} className={field} />
            <p className="text-xs text-gray-500 mt-1">0 = no discount. A match keeps its discount for 7 days.</p>
          </div>
        </div>
      </Card>

      <Card title="Free gift packaging" hint={'Shown when the customer chooses "A Gift". It adds nothing to the price and is written on the order.'}>
        <div className="flex flex-wrap items-start gap-4">
          <span className="relative w-28 h-28 shrink-0 bg-gray-100 rounded overflow-hidden grid place-items-center text-xs text-gray-400">{form.pack.image ? <Image src={form.pack.image} alt="" fill sizes="112px" className="object-cover" /> : "No photo"}</span>
          <div className="flex-1 min-w-56 space-y-2">
            <div className="flex flex-wrap items-center gap-3">
              <label className="relative px-4 py-2 text-sm border border-gray-200 rounded cursor-pointer hover:bg-gray-50 focus-within:ring-2 focus-within:ring-[#A8975E]">
                {uploading ? "Uploading..." : form.pack.image ? "Replace photo" : "Upload photo"}
                <input type="file" accept="image/*" className="sr-only" disabled={uploading} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void upload(f); }} />
              </label>
              {form.pack.image && <button type="button" onClick={() => setPack({ image: "" })} className="text-xs text-red-500 hover:underline">Remove photo</button>}
            </div>
            <label className={small} htmlFor="glow-photo">or paste the link of a photo</label>
            <input id="glow-photo" type="url" key={form.pack.image} defaultValue={form.pack.image} placeholder="https://" className={field}
              onBlur={(e) => { const v = e.target.value.trim(); if (v === form.pack.image) return; if (!v || /^https:\/\/\S+$/.test(v)) setPack({ image: v }); else { alert("The link must start with https://"); e.target.value = form.pack.image; } }} />
          </div>
        </div>
        <Both id="glow-pack" label="Packaging title" max={80} en={form.pack.title} ar={form.pack.titleAr} onEn={(title) => setPack({ title })} onAr={(titleAr) => setPack({ titleAr })} />
        <Both id="glow-pack-text" label="Short description" long en={form.pack.text} ar={form.pack.textAr} onEn={(text) => setPack({ text })} onAr={(textAr) => setPack({ textAr })} />
        <div className="flex items-start justify-between gap-4">
          <span>
            <span className="block text-sm text-gray-800">Gift card with the person&apos;s name</span>
            <span className="block text-xs text-gray-500">{form.pack.note ? "The customer can type a name and sees it on a small card. You get the name on the order." : "Customers are not asked for a name."}</span>
          </span>
          <Toggle on={form.pack.note} label="Gift card with the person's name" onChange={(v) => setPack({ note: v })} />
        </div>
      </Card>

      </div>

      <div hidden={tab !== "settings" && !dirty} className="fixed bottom-0 inset-x-0 lg:left-60 z-30 bg-white border-t border-gray-200 px-5 py-3 flex items-center justify-end gap-4">
        <p role="status" className={`text-sm ${note ? (note.ok ? "text-green-700" : "text-red-600") : "text-gray-500"}`}>{note?.text ?? (dirty ? "You have changes that are not saved." : "")}</p>
        <button type="button" onClick={save} disabled={saving || uploading || !dirty} className="px-6 py-2 text-sm bg-[#A8975E] text-white rounded hover:bg-[#8A7A4A] disabled:opacity-60 shrink-0">{saving ? "Saving..." : "Save"}</button>
      </div>
    </div>
  );
}
