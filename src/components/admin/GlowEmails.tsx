"use client";

import { useState } from "react";
import type { GlowPerson } from "@/lib/glow/server";

const PAGE = 100;
/** a day by the shop's clock, whatever the computer is set to */
const day = (ms: number) => new Date(ms).toLocaleDateString("en-GB", { timeZone: "Africa/Cairo", day: "numeric", month: "short", year: "numeric" });
const iso = (ms: number) => new Date(ms).toLocaleDateString("en-CA", { timeZone: "Africa/Cairo" });
/** for a spreadsheet: a text that starts like a formula stays a text */
const cell = (x: string | number) => `"${String(x).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;

/** The emails that used the spin, to read, copy or download */
export default function GlowEmails({ people }: { people: GlowPerson[] }) {
  const [search, setSearch] = useState("");
  const [many, setMany] = useState(PAGE);
  const [note, setNote] = useState("");
  const shown = people.filter((p) => p.email.includes(search.trim().toLowerCase()));

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(shown.map((p) => p.email).join(", "));
      setNote(shown.length === 1 ? "1 email copied." : `${shown.length} emails copied.`);
    } catch { setNote("Could not copy. Use Download instead."); }
  };
  const download = () => {
    const rows = [["Email", "Spins", "First spin", "Last spin"], ...shown.map((p) => [p.email, p.spins, iso(p.first), iso(p.last)])];
    // the first character tells Excel that the file is UTF-8
    const url = URL.createObjectURL(new Blob(["\uFEFF" + rows.map((r) => r.map(cell).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `urpiece-spin-emails-${iso(Date.now())}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="bg-white rounded-lg p-5 border border-gray-100 space-y-4">
      <div>
        <h2 className="font-medium text-gray-800 text-sm">Emails from the spin</h2>
        <p className="text-xs text-gray-500 mt-1">Everyone who made at least one spin, the newest first. Gmail addresses are saved without their dots, and emails still reach them.</p>
      </div>

      {people.length === 0 ? <p className="py-6 text-sm text-gray-500 text-center">No one has used the spin yet.</p> : <>
        <div className="flex flex-wrap items-center gap-2">
          <input type="search" value={search} onChange={(e) => { setSearch(e.target.value); setMany(PAGE); setNote(""); }} placeholder="Search by email" aria-label="Search by email" className="basis-full sm:basis-0 grow min-w-0 border border-gray-200 rounded px-3 py-2 text-sm" />
          <button type="button" onClick={copy} disabled={!shown.length} className="grow sm:grow-0 px-4 py-2 text-sm text-gray-700 border border-gray-200 rounded hover:bg-gray-50 disabled:opacity-50">Copy {search.trim() ? "these" : "all"} ({shown.length})</button>
          <button type="button" onClick={download} disabled={!shown.length} className="grow sm:grow-0 px-4 py-2 text-sm bg-[#A8975E] text-white rounded hover:bg-[#8A7A4A] disabled:opacity-50">Download for Excel</button>
        </div>
        <p role="status" className="text-xs text-gray-600 empty:hidden">{note}</p>

        {shown.length === 0 ? <p className="py-6 text-sm text-gray-500 text-center">No email like this.</p> : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-xs text-gray-500 border-b border-gray-200">
                <th scope="col" className="py-2 pe-3 text-start font-normal">Email</th>
                <th scope="col" className="py-2 ps-3 sm:pe-3 text-end font-normal">Spins</th>
                <th scope="col" className="py-2 px-3 text-end font-normal hidden sm:table-cell">First spin</th>
                <th scope="col" className="py-2 ps-3 text-end font-normal hidden sm:table-cell">Last spin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {shown.slice(0, many).map((p) => (
                <tr key={p.email}>
                  <td className="py-2.5 pe-3 text-gray-800 wrap-anywhere">{p.email}<span className="block text-xs text-gray-500 sm:hidden">Last spin {day(p.last)}</span></td>
                  <td className="py-2.5 ps-3 sm:pe-3 text-end align-top tabular-nums text-gray-700">{p.spins}</td>
                  <td className="py-2.5 px-3 text-end whitespace-nowrap text-gray-600 hidden sm:table-cell">{day(p.first)}</td>
                  <td className="py-2.5 ps-3 text-end whitespace-nowrap text-gray-600 hidden sm:table-cell">{day(p.last)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {shown.length > many && <button type="button" onClick={() => setMany(many + PAGE)} className="text-sm text-gray-700 underline">Show more ({shown.length - many} left)</button>}
      </>}

      <p className="text-xs text-gray-500 border-t border-gray-100 pt-4">Customers are told their email is only used to count their spins. Before you send them offers, change that line in Site Text, under Spin Your Glow.</p>
    </section>
  );
}
