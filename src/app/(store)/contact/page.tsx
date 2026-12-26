import RichText from "@/components/RichText";
import { fieldSizeStyle } from "@/lib/rich";
import { parseJson } from "@/lib/utils";
import { getT } from "@/lib/texts/server";
import { getLang } from "@/lib/lang-server";
import { cx } from "@/lib/localize";
import { loadMainSection } from "@/lib/section-merge";
import Rays from "@/components/store/Rays";
import { pageMeta } from "@/lib/seo";
import { sharePhoto } from "@/lib/share-photo";
import { inkOnCream } from "@/lib/ink";
import FontScope from "@/components/store/sections/FontScope";
import PageSections from "@/components/store/sections/PageSections";
import SectionLists from "@/components/store/sections/SectionLists";
import { parseContactLinks, linkHref, typeInfo } from "@/lib/contact-links";
import { L } from "@/lib/localize";

import { Txt } from "@/components/store/TextsProvider";
export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return pageMeta({ title: t("contact.metaTitle"), description: t("contact.intro") || t("site.description"), path: "/contact", image: await sharePhoto() });
}

export default async function ContactPage() {
  const t = await getT();
  const section = await loadMainSection("contact", "contact");
  const lang = await getLang();
  const c = section ? parseJson<Record<string, string>>(section.content, {}) : {};

  const eyebrow = cx(c, "eyebrow", lang) || "Get in Touch";
  const heading = cx(c, "heading", lang) || "Contact Us";
  // links the admin added: Instagram, WhatsApp, phone, email, any social
  const links = parseContactLinks(c.contactLinks)
    .map((l) => ({ ...l, href: linkHref(l.type, l.value), info: typeInfo(l.type) }))
    .filter((l) => l.href);
  const supportEmail = c.supportEmail || "hello@urpiece.com";
  const paymentNote = cx(c, "paymentNote", lang) || "We accept payment via InstaPay. After placing your order, you'll receive instructions to complete your transfer.";
  const shippingNote = cx(c, "shippingNote", lang) || "Orders are shipped within 2–5 business days. Delivery times vary by location.";

  const intro = t("contact.intro");

  return (
    <div data-font-area="contact" className="pb-20 md:pb-28 min-h-screen">
      <PageSections page="contact" position="top" />
      <FontScope content={c}>
        <div className="contact-top">
        <header className="page-head">
          {eyebrow && <p className="eyebrow mb-3" style={{ color: inkOnCream(c.eyebrowColor) }}><RichText text={eyebrow} style={fieldSizeStyle(c, "eyebrow")} /></p>}
          {heading && (
            <h1 className={`font-serif page-title ${heading.length > 18 ? "page-title-long" : ""}`} style={{ color: inkOnCream(c.headingColor) }}>
              <span className="relative"><RichText text={heading} style={fieldSizeStyle(c, "heading")} />{links.length > 0 && <Rays grow="load" lit={links.length} inner={1.02} reach={0.8} last={-30} />}</span>
            </h1>
          )}
          {intro && <p className="mt-6 text-base md:text-lg text-[var(--dark-muted)] leading-relaxed max-w-[46ch]">{intro}</p>}
        </header>

        <div className="contact-list">
          {links.length > 0 && (
            <div>
              <h2 className="sr-only"><Txt k="contact.links.title" /></h2>
              <ul>
                {links.map((l, i) => {
                  const external = l.href.startsWith("http");
                  const shown = l.type === "whatsapp" || l.type === "phone" || l.type === "email" || l.label ? l.value : l.value.replace(/^https?:\/\/(www\.)?/, "");
                  return (
                    <li key={i}>
                      <a href={l.href} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})} className="reach">
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0 text-[var(--gold-ink)]" dangerouslySetInnerHTML={{ __html: l.info.icon }} />
                        <span className="min-w-0">
                          <span className="block font-serif text-[1.9rem] md:text-[2.6rem] leading-[1.05] text-[var(--dark)]">{L(lang, l.label, l.label_ar) || l.info.name}</span>
                          <span dir="auto" className="block text-base text-[var(--muted-ink)] truncate mt-1">{shown}</span>
                        </span>
                      </a>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

        </div>
        </div>

        <div className="max-w-7xl mx-auto px-[1.35rem] mt-14 md:mt-24">
          <div className="grid gap-9 md:grid-cols-3 md:gap-12 text-base text-[var(--dark-muted)] leading-relaxed">
            {supportEmail && (
              <div>
                <h2 className="font-serif text-2xl text-[var(--dark)] mb-1.5"><Txt k="contact.support.title" /></h2>
                <p><Txt k="contact.support.body" /></p>
                <a href={`mailto:${supportEmail}`} dir="ltr" className="inline-flex items-center min-h-11 text-[1.05rem] text-[var(--gold-ink)] underline underline-offset-[6px] decoration-1 break-all">{supportEmail}</a>
              </div>
            )}
            {paymentNote && (
              <div>
                <h2 className="font-serif text-2xl text-[var(--dark)] mb-1.5"><Txt k="contact.payment.title" /></h2>
                <p><RichText text={paymentNote} style={fieldSizeStyle(c, "paymentNote")} /></p>
              </div>
            )}
            {shippingNote && (
              <div>
                <h2 className="font-serif text-2xl text-[var(--dark)] mb-1.5"><Txt k="contact.shipping.title" /></h2>
                <p><RichText text={shippingNote} style={fieldSizeStyle(c, "shippingNote")} /></p>
              </div>
            )}
          </div>
        </div>
      </FontScope>
      <SectionLists section={section} />
      <PageSections page="contact" position="bottom" />
    </div>
  );
}
