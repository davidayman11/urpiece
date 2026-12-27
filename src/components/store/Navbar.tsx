"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCartStore } from "@/lib/store/cart";
import LanguageSwitch from "@/components/store/LanguageSwitch";
import Rays from "@/components/store/Rays";
import RichText from "@/components/RichText";
import { useT, Txt } from "@/components/store/TextsProvider";

const NAV_LINKS: [string, string][] = [
  ["nav.menu.home", "/"],
  ["nav.menu.shop", "/shop"],
  ["nav.menu.bundles", "/bundles"],
  ["nav.menu.about", "/about"],
  ["nav.menu.contact", "/contact"],
  ["nav.menu.orders", "/orders"],
];

const BAG = Array.from({ length: 12 }, (_, i) => {
  const a = ((i * 30 - 90) * Math.PI) / 180, to = i % 2 ? 20 : 21.4;
  const n = (v: number) => Math.round(v * 100) / 100;
  return { x1: n(22 + Math.cos(a) * 16.4), y1: n(22 + Math.sin(a) * 16.4), x2: n(22 + Math.cos(a) * to), y2: n(22 + Math.sin(a) * to) };
});

/** The bag wears twelve rays. They light up as the order gets closer to free shipping (or one per piece, if there is none). */
function Bag({ freeMin }: { freeMin: number }) {
  const t = useT();
  const count = useCartStore((s) => s.items.reduce((a, i) => a + i.quantity, 0));
  const sum = useCartStore((s) => s.items.reduce((a, i) => a + i.price * i.quantity, 0));
  const [ready, setReady] = useState(false);
  const [glow, setGlow] = useState(false);
  const before = useRef(-1);
  useEffect(() => { setReady(true); }, []); // eslint-disable-line react-hooks/set-state-in-effect
  useEffect(() => {
    const grew = before.current >= 0 && count > before.current;
    before.current = count;
    if (!grew) return;
    setGlow(true);
    const id = setTimeout(() => setGlow(false), 850);
    return () => clearTimeout(id);
  }, [count]);
  const n = ready ? count : 0;
  const lit = !ready || count === 0 ? 0 : freeMin > 0 ? Math.min(12, Math.max(1, Math.floor((sum / freeMin) * 12))) : Math.min(12, count);
  return (
    <Link href="/cart" className={`bag ${glow ? "is-added" : ""}`} aria-label={n ? `${t("nav.cart")} (${n})` : t("nav.cart")}>
      <svg className="bag-rays" viewBox="0 0 44 44" aria-hidden="true">
        {n > 0 && BAG.map((r, i) => <line key={i} {...r} className={i < lit ? "on" : undefined} />)}
      </svg>
      <svg width={n ? 25 : 21} height={n ? 25 : 21} viewBox="0 0 21 21" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
        <path d="M3.4 6.8h14.2l1 11.7H2.4z" fill={n ? "currentColor" : "none"} /><path d={n ? "M7.2 6.8V5.4a3.3 3.3 0 0 1 6.6 0v1.4" : "M7.2 9V5.6a3.3 3.3 0 0 1 6.6 0V9"} />
      </svg>
      {n > 0 && <span className="absolute top-[20px] text-[0.72rem] leading-none font-medium tabular-nums text-[var(--cream)]">{n > 99 ? "99+" : n}</span>}
    </Link>
  );
}

export default function Navbar({ tagline = "", customerName = "", hasBundles = false, freeMin = 0, collections = [] }: { /** links under "Collections" in the phone menu, picked in Admin > Pages > Site Settings */ collections?: { href: string; label: string }[]; tagline?: string; customerName?: string; hasBundles?: boolean; freeMin?: number }) {
  const t = useT();
  const router = useRouter();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQ, setSearchQ] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  const openerRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const links = NAV_LINKS.filter(([, href]) => href !== "/bundles" || hasBundles);
  const isOn = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href) || (href === "/bundles" && pathname.startsWith("/bundle/")) || (href === "/shop" && pathname.startsWith("/product/")));

  const closeSearch = () => { setSearchOpen(false); setSearchQ(""); };
  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQ.trim()) { router.push(`/shop?q=${encodeURIComponent(searchQ.trim())}`); closeSearch(); }
  };
  const closeMenu = () => setMenuOpen(false);

  useEffect(() => { if (searchOpen) searchRef.current?.focus(); }, [searchOpen]);
  useEffect(() => {
    if (!menuOpen && !searchOpen) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { if (menuOpen) openerRef.current?.focus(); setMenuOpen(false); closeSearch(); } };
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [menuOpen, searchOpen]);
  useEffect(() => {
    if (!menuOpen) return;
    closeRef.current?.focus({ preventScroll: true });
    document.documentElement.style.overflow = "hidden";
    return () => { document.documentElement.style.overflow = ""; };
  }, [menuOpen]);

  const iconBtn = "w-11 h-11 grid place-items-center shrink-0";
  const searchIcon = (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.6-4.6" /></svg>
  );
  const cross = (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true"><path d="M2 2l14 14M16 2 2 16" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" /></svg>
  );

  return (
    <>
      <header data-font-area="menu" style={{ top: "var(--announce-h, 0px)", viewTransitionName: "site-header" }} className="fixed inset-x-0 z-50 bg-[var(--cream)] text-[var(--dark)]">
        <div className="max-w-[84rem] mx-auto h-[60px] px-2.5 md:px-6 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          <div className="flex items-center">
            <button ref={openerRef} onClick={() => setMenuOpen(true)} className={`${iconBtn} lg:hidden`} aria-label={t("nav.openMenu")} aria-expanded={menuOpen}>
              {/* three rays of the mark instead of three bars */}
              <svg className="flip-rtl" width="22" height="16" viewBox="0 0 22 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" aria-hidden="true"><path d="M1 8h20M1 5 17 1M1 11l16 4" /></svg>
            </button>
            <nav className="hidden lg:flex items-center gap-7" aria-label={t("nav.brand")}>
              {links.filter(([, href]) => href !== "/" && href !== "/orders").map(([k, href]) => (
                <Link key={href} href={href} aria-current={isOn(href) ? "page" : undefined} className="nav-link"><Txt k={k} /></Link>
              ))}
            </nav>
          </div>

          <Link href="/" className="justify-self-center py-2" aria-label={t("nav.brand")}>
            <span className="wordmark block font-normal text-[0.86rem] md:text-[1.15rem] leading-none -me-[0.2em] text-[var(--gold-ink)] whitespace-nowrap"><Txt k="nav.brand" /></span>
          </Link>

          <div className="flex items-center justify-end">
            <span className="hidden lg:block me-3"><LanguageSwitch className="nav-link" /></span>
            <button onClick={() => setSearchOpen(true)} className={iconBtn} aria-label={t("nav.search")}>{searchIcon}</button>
            <Link
              href={customerName ? "/account" : "/account/login"}
              className={`${iconBtn} !hidden lg:!grid`}
              aria-label={customerName ? t("nav.account") : t("nav.signIn")}
              title={customerName ? t("nav.greeting", { name: customerName.split(" ")[0] }) : t("nav.signIn")}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" /></svg>
            </Link>
            <Bag freeMin={freeMin} />
          </div>
        </div>
      </header>

      {searchOpen && (
        <div className="fixed inset-0 z-[200]" style={{ top: "var(--announce-h, 0px)" }} role="dialog" aria-modal="true" aria-label={t("nav.search")}>
          <div className="absolute inset-0 bg-[#1C1711]/55" onClick={closeSearch} />
          <form onSubmit={submitSearch} className="relative bg-[var(--cream)] px-5 md:px-8 pt-5 pb-7">
            <div className="search-line max-w-4xl mx-auto flex items-center gap-1 border-b border-[var(--gold-dark)]">
              <input
                ref={searchRef}
                type="search"
                enterKeyHint="search"
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                aria-label={t("nav.search")}
                placeholder={t("nav.searchPlaceholder")}
                className="flex-1 min-w-0 h-14 bg-transparent font-serif text-[1.3rem] md:text-4xl text-[var(--dark)] placeholder-[var(--muted-ink)] outline-none"
              />
              <button type="submit" className={iconBtn} aria-label={t("nav.search")}>{searchIcon}</button>
              <button type="button" onClick={closeSearch} className={iconBtn} aria-label={t("nav.searchClose")}>{cross}</button>
            </div>
          </form>
        </div>
      )}

      {/* Phone menu: opens from the side the page starts on */}
      <div data-font-area="menu" inert={!menuOpen} className={`fixed inset-0 z-[100] lg:hidden ${menuOpen ? "" : "pointer-events-none"}`}>
        <div className={`absolute inset-0 bg-[#1C1711] transition-opacity duration-500 ${menuOpen ? "opacity-55" : "opacity-0"}`} onClick={closeMenu} />
        <div
          role="dialog" aria-modal="true" aria-label={t("nav.brand")}
          className={`absolute inset-y-0 start-0 w-[min(88vw,24rem)] bg-[var(--cream)] text-[var(--dark)] flex flex-col overflow-y-auto overflow-x-clip transition-[translate,visibility] duration-500 ease-[var(--silk)] ${menuOpen ? "translate-x-0 visible" : "-translate-x-full rtl:translate-x-full invisible"}`}
        >
          <div className="flex items-center justify-between ps-6 pe-2.5 h-[68px] shrink-0">
            <span className="wordmark text-[0.86rem] text-[var(--gold-ink)]"><Txt k="nav.brand" /></span>
            <button ref={closeRef} onClick={closeMenu} className={iconBtn} aria-label={t("nav.closeMenu")}>{cross}</button>
          </div>
          <nav className="px-6 pt-3 pb-6 flex flex-col">
            {links.map(([k, href]) => (
              <Link key={href} href={href} onClick={closeMenu} aria-current={isOn(href) ? "page" : undefined} className="font-serif text-[2.35rem] leading-[1.32] w-fit">
                <span className="relative">
                  <Txt k={k} />
                  {isOn(href) && <Rays key={String(menuOpen)} grow="load" inner={0.5} reach={0.42} />}
                </span>
              </Link>
            ))}
          </nav>
          <div className="px-6 py-5 bg-[var(--cream-dark)] mt-auto">
            {collections.length > 0 && (
              <>
                <p className="eyebrow mb-2"><Txt k="nav.drawer.collections" /></p>
                <div className="grid grid-cols-2 gap-x-6 mb-4">
                  {collections.map((c, i) => (
                    <Link key={i} href={c.href} onClick={closeMenu} className="min-h-11 py-1 flex items-center text-[1.05rem] leading-tight"><span className="min-w-0 break-words"><RichText text={c.label} /></span></Link>
                  ))}
                </div>
              </>
            )}
            <div className="flex flex-wrap items-center gap-x-6 text-[1.05rem]">
              {customerName ? (
                <Link href="/account" onClick={closeMenu} className="min-h-11 flex items-center"><Txt k="nav.drawer.greetingAccount" vars={{ name: customerName.split(" ")[0] }} /></Link>
              ) : (
                <>
                  <Link href="/account/login" onClick={closeMenu} className="min-h-11 flex items-center"><Txt k="nav.signIn" /></Link>
                  <Link href="/account/register" onClick={closeMenu} className="min-h-11 flex items-center"><Txt k="nav.drawer.createAccount" /></Link>
                </>
              )}
              <LanguageSwitch className="min-h-11 text-[1.05rem] font-medium text-[var(--gold-ink)]" />
            </div>
            {tagline && <p className="mt-3 font-serif italic text-[1.1rem] text-[var(--muted-ink)]">{tagline}</p>}
          </div>
        </div>
      </div>
    </>
  );
}
