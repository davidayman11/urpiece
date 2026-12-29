"use client";

import { useEffect, useState } from "react";
import DestinationSelect from "@/components/admin/DestinationSelect";
import { MAX_HEADER_LINKS, MAX_LABEL, type HeaderLink, type HeaderWhere } from "@/lib/header-links";
import type { LinkTargets } from "@/lib/link-targets";

const field = "w-full border border-gray-200 rounded px-3 py-2 text-sm bg-white";
const small = "text-xs text-gray-500 mb-1 block";
const WHERE: Record<HeaderWhere, string> = { all: "Computer and phone", desktop: "Computer only", phone: "Phone menu only" };

function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} className={`relative w-11 h-6 rounded-full transition-colors shrink-0 ${on ? "bg-[#A8975E]" : "bg-gray-300"}`}>
      <span className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${on ? "translate-x-5" : ""}`} />
    </button>
  );
}

/** Why customers don't see a link although it is switched on */
function whyHidden(url: string, targets: LinkTargets, closed: string[]): string {
  if (closed.includes(url)) return url === "/spin" ? "Not shown now: the spin is turned off" : "Not shown now: there is no active bundle";
  const one = [...targets.collections, ...targets.bundles].find((t) => t.value === url);
  if (one && !one.live) return `Not shown now: "${one.label}" is hidden`;
  return !one && /^\/(shop\?category=[^&#]+|bundle\/[^/?#]+)$/.test(url) ? "Not shown: this page was deleted" : "";
}

/** Admin > Header Navigation: the links and buttons at the top of the site */
export default function NavigationClient({ links: saved0, original, targets, closed }: { links: HeaderLink[]; /** the header before any change */ original: HeaderLink[]; targets: LinkTargets; /** pages that are off right now */ closed: string[] }) {
  const [links, setLinks] = useState(saved0);
  const [saved, setSaved] = useState(saved0);
  const [openId, setOpenId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const dirty = JSON.stringify(links) !== JSON.stringify(saved);

  // closing the tab with changes that are not saved asks first
  useEffect(() => {
    if (!dirty) return;
    const stay = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", stay);
    return () => window.removeEventListener("beforeunload", stay);
  }, [dirty]);

  const change = (next: HeaderLink[]) => { setLinks(next); setNote(null); };
  const edit = (id: string, v: Partial<HeaderLink>) => change(links.map((l) => (l.id === id ? { ...l, ...v } : l)));
  const move = (i: number, by: 1 | -1) => { const n = [...links]; [n[i], n[i + by]] = [n[i + by], n[i]]; change(n); };
  const add = () => {
    const id = `link-${Date.now().toString(36)}`;
    change([...links, { id, label: "", label_ar: "", url: "", newTab: false, on: true, where: "all", look: "link" }]);
    setOpenId(id);
  };
  /** a page picked from the list also gives the link its name, unless there is one already */
  const pick = (l: HeaderLink, url: string) => {
    const known = [...targets.collections, ...targets.bundles, ...original.map((o) => ({ value: o.url, label: o.label, labelAr: o.label_ar }))];
    const name = known.find((k) => k.value === url), before = known.find((k) => k.value === l.url);
    const own = l.label.trim() && l.label !== before?.label.trim();
    edit(l.id, { url, ...(own || !name ? {} : { label: name.label.trim().slice(0, MAX_LABEL), label_ar: (name.labelAr ?? "").slice(0, MAX_LABEL) }) });
  };

  const save = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/admin/navigation", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ links }) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) setNote({ ok: false, text: d.error || "Could not save. Please try again." });
      else { setLinks(d.links); setSaved(d.links); setOpenId(null); setNote({ ok: true, text: "Saved. The header is updated on the site." }); }
    } catch { setNote({ ok: false, text: "Could not save (no connection). Please try again." }); }
    setSaving(false);
  };

  return (
    <div className="max-w-3xl space-y-5 pb-24">
      <div>
        <h1 className="text-2xl font-semibold text-gray-800">Header Navigation</h1>
        <p className="text-sm text-gray-500 mt-1">The links and buttons at the top of the site, in this order. On a computer, the ones that don&apos;t fit go into a &quot;More&quot; menu by themselves. The logo, search, account and cart always stay.</p>
      </div>

      {/* nothing can change while it is being saved, so no edit is lost */}
      <fieldset disabled={saving} className="space-y-5 min-w-0">
      {links.length === 0 && <p className="bg-white rounded-lg border border-gray-100 p-6 text-sm text-gray-500 text-center">There are no links in the header. Add one, or go back to the original links.</p>}
      <ol className="space-y-3">
        {links.map((l, i) => {
          const open = openId === l.id;
          const name = l.label || "New link";
          const hidden = l.on ? whyHidden(l.url, targets, closed) : "";
          const id = `nav-${l.id}`;
          return (
            <li key={l.id} className={`bg-white rounded-lg border ${open ? "border-[#A8975E]" : "border-gray-100"}`}>
              <div className="flex items-center gap-3 p-3 flex-wrap sm:flex-nowrap">
                <div className="flex flex-col shrink-0">
                  <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move ${name} up`} className="w-9 h-7 grid place-items-center text-gray-500 hover:text-gray-900 disabled:opacity-25">↑</button>
                  <button type="button" onClick={() => move(i, 1)} disabled={i === links.length - 1} aria-label={`Move ${name} down`} className="w-9 h-7 grid place-items-center text-gray-500 hover:text-gray-900 disabled:opacity-25">↓</button>
                </div>
                <div className={`flex-1 min-w-0 ${l.on ? "" : "opacity-50"}`}>
                  <p className="text-sm font-medium text-gray-800 break-words">
                    {l.look === "button" ? <span className="inline-block bg-[#8A3F53] text-white rounded-sm px-2 py-0.5">{name}</span> : name}
                  </p>
                  <p className="text-xs text-gray-500 break-all mt-0.5">{l.url || "No link yet"}{l.newTab ? " · new tab" : ""}{l.where !== "all" ? ` · ${WHERE[l.where].toLowerCase()}` : ""}</p>
                  {hidden && <p className="text-xs text-amber-700 mt-0.5">{hidden}</p>}
                </div>
                <div className="flex items-center gap-3 ml-auto text-sm">
                  <span className="text-xs text-gray-500 w-11 text-right">{l.on ? "Shown" : "Hidden"}</span>
                  <Toggle on={l.on} label={`Show ${name}`} onChange={(on) => edit(l.id, { on })} />
                  <button type="button" onClick={() => setOpenId(open ? null : l.id)} aria-expanded={open} aria-controls={id} className="min-h-9 px-2 text-[#8A7A4A] hover:underline">{open ? "Close" : "Edit"}</button>
                  <button type="button" onClick={() => change(links.filter((x) => x.id !== l.id))} aria-label={`Remove ${name}`} className="min-h-9 px-2 text-red-500 hover:underline">Remove</button>
                </div>
              </div>
              {open && (
                <div id={id} className="border-t border-gray-100 p-4 space-y-4">
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div><label className={small} htmlFor={`${id}-to`}>Page in the shop</label><DestinationSelect id={`${id}-to`} value={l.url} onChange={(url) => pick(l, url)} targets={targets} placeholder="— Choose a page —" /></div>
                    <div>
                      <label className={small} htmlFor={`${id}-url`}>Or type any link</label>
                      <input id={`${id}-url`} dir="ltr" value={l.url} maxLength={1000} onChange={(e) => edit(l.id, { url: e.target.value })} placeholder="/shop or https://instagram.com/…" className={field} />
                    </div>
                    <div><label className={small} htmlFor={`${id}-en`}>Text</label><input id={`${id}-en`} value={l.label} maxLength={MAX_LABEL} onChange={(e) => edit(l.id, { label: e.target.value })} className={field} /></div>
                    <div><label className={small} htmlFor={`${id}-ar`}>Text (Arabic)</label><input id={`${id}-ar`} dir="rtl" value={l.label_ar} maxLength={MAX_LABEL} onChange={(e) => edit(l.id, { label_ar: e.target.value })} className={field} /></div>
                    <div>
                      <label className={small} htmlFor={`${id}-look`}>Style</label>
                      <select id={`${id}-look`} value={l.look} onChange={(e) => edit(l.id, { look: e.target.value === "button" ? "button" : "link" })} className={field}>
                        <option value="link">Plain link</option>
                        <option value="button">Highlighted button</option>
                      </select>
                    </div>
                    <div>
                      <label className={small} htmlFor={`${id}-where`}>Show on</label>
                      <select id={`${id}-where`} value={l.where} onChange={(e) => edit(l.id, { where: e.target.value as HeaderWhere })} className={field}>
                        {(Object.keys(WHERE) as HeaderWhere[]).map((w) => <option key={w} value={w}>{WHERE[w]}</option>)}
                      </select>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Toggle on={l.newTab} label="Open in a new tab" onChange={(newTab) => edit(l.id, { newTab })} />
                    <span className="text-sm text-gray-700">Open in a new tab</span>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ol>

      <div className="flex items-center gap-4 flex-wrap">
        <button type="button" onClick={add} disabled={links.length >= MAX_HEADER_LINKS} className="px-4 py-2 text-sm border border-gray-200 bg-white rounded hover:bg-gray-50 disabled:opacity-50">+ Add a link</button>
        <button type="button" onClick={() => { change(original); setOpenId(null); }} className="text-sm text-gray-500 hover:text-gray-800 underline underline-offset-4">Back to the original links</button>
      </div>
      <p className="text-xs text-gray-500">The phone menu also has a Collections list under these links. Change it in Pages &amp; Sections, Site Settings.</p>
      </fieldset>

      <div className="fixed bottom-0 inset-x-0 lg:left-60 z-30 bg-white border-t border-gray-200 px-5 py-3 flex items-center justify-end gap-4">
        <p role="status" className={`text-sm ${note ? (note.ok ? "text-green-700" : "text-red-600") : "text-gray-500"}`}>{note?.text ?? (dirty ? "You have changes that are not saved." : "")}</p>
        <button type="button" onClick={save} disabled={saving || !dirty} className="px-6 py-2 text-sm bg-[#A8975E] text-white rounded hover:bg-[#8A7A4A] disabled:opacity-60 shrink-0">{saving ? "Saving..." : "Save"}</button>
      </div>
    </div>
  );
}
