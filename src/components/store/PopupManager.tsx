"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useT, Txt } from "@/components/store/TextsProvider";

interface PopupData {
  id: string;
  heading?: string;
  body?: string;
  buttonText?: string;
  buttonUrl?: string;
  image?: string;
  promoCode?: string | null;
  frequency: string;
}

export default function PopupManager() {
  const t = useT();
  const [popup, setPopup] = useState<PopupData | null>(null);
  const [visible, setVisible] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch("/api/popups/active");
        if (!res.ok) return;
        const data: PopupData = await res.json();
        if (!data) return;

        const storageKey = `popup-seen-${data.id}`;
        if (data.frequency === "ONCE_EVER" && localStorage.getItem(storageKey)) return;
        if (data.frequency === "ONCE_PER_SESSION" && sessionStorage.getItem(storageKey)) return;

        setTimeout(() => {
          setPopup(data);
          setVisible(true);
          fetch(`/api/popups/${data.id}/view`, { method: "POST" }).catch(() => {});
        }, 1500);

        if (data.frequency === "ONCE_PER_SESSION") sessionStorage.setItem(storageKey, "1");
        if (data.frequency === "ONCE_EVER") localStorage.setItem(storageKey, "1");
      } catch {}
    }
    load();
  }, []);

  useEffect(() => {
    if (!visible) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setVisible(false); };
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [visible]);

  if (!visible || !popup) return null;

  const dismiss = () => setVisible(false);
  const copyCode = async (code: string) => {
    try { await navigator.clipboard.writeText(code); }
    catch {
      const ta = document.createElement("textarea");
      ta.value = code; document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); } catch {}
      document.body.removeChild(ta);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div data-font-area="popup" className="fixed inset-0 z-[200] flex items-center justify-center p-4" onClick={dismiss}>
      <div className="absolute inset-0 bg-[#1C1711]/50 backdrop-blur-sm" />
      <div
        role="dialog" aria-modal="true" aria-label={popup.heading || t("popup.imageAlt")}
        className="relative bg-[#F5EFE2] max-w-sm w-full shadow-2xl animate-fade-up"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={dismiss}
          aria-label={t("popup.close")}
          className="absolute top-2 end-2 z-10 w-11 h-11 grid place-items-center rounded-full bg-[#F5EFE2] text-[#1C1711]"
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <path d="M2 2l12 12M14 2 2 14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
          </svg>
        </button>

        {popup.image && (
          <div className="relative aspect-video">
            <Image src={popup.image} alt={t("popup.imageAlt")} fill sizes="(min-width:640px) 432px, 100vw" className="object-cover" />
          </div>
        )}

        <div className="p-8 text-center">
          {popup.heading && (
            <h2 className="font-serif text-3xl font-light text-[#1C1711] mb-3">{popup.heading}</h2>
          )}
          {popup.body && (
            <p className="text-sm text-[#5A5040] leading-relaxed mb-6">{popup.body}</p>
          )}
          {popup.promoCode && (
            <div className="mb-6">
              <p className="text-sm text-[var(--muted-ink)] mb-2">{t("popup.promoLabel")}</p>
              <div className="flex items-stretch border border-dashed border-[#A8975E] bg-[#FBF8F0]">
                <span dir="ltr" className="flex-1 px-4 py-3 text-lg font-medium text-[#1C1711] select-all">{popup.promoCode}</span>
                <button
                  type="button"
                  onClick={() => copyCode(popup.promoCode as string)}
                  className="btn !ps-5 !pe-7"
                >
                  {copied ? t("popup.copied") : t("popup.copy")}
                </button>
              </div>
            </div>
          )}
          {popup.buttonText && popup.buttonUrl && (
            <Link
              href={popup.buttonUrl}
              onClick={() => {
                fetch(`/api/popups/${popup.id}/click`, { method: "POST" }).catch(() => {});
                dismiss();
              }}
              className="btn"
            >
              {popup.buttonText}
            </Link>
          )}
          <button
            onClick={dismiss}
            className="mt-4 block w-full text-[0.88rem] text-[var(--muted-ink)] hover:text-[#5A5040] "
          >
            <Txt k="popup.noThanks" />
          </button>
        </div>
      </div>
    </div>
  );
}
