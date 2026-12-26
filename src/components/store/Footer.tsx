import RichText from "@/components/RichText";
import { fieldSizeStyle } from "@/lib/rich";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { parseJson } from "@/lib/utils";
import { getT } from "@/lib/texts/server";
import { getLang } from "@/lib/lang-server";
import { cx } from "@/lib/localize";
import Rays from "@/components/store/Rays";
import { Txt } from "@/components/store/TextsProvider";

async function getSiteSettings() {
  const section = await prisma.siteSection.findFirst({
    where: { pageSlug: "site", type: "settings", isVisible: true },
  });
  return section ? parseJson<Record<string, string>>(section.content, {}) : {};
}

const LINKS = [["footer.link.shop", "/shop"], ["footer.link.about", "/about"], ["footer.link.contact", "/contact"], ["footer.link.orders", "/orders"]];

/** The page ends on the sticker of the gift box: the name in large letters with its rays behind it. */
export default async function Footer() {
  const [s, t, lang] = await Promise.all([getSiteSettings(), getT(), getLang()]);
  const contactEmail = s.contactEmail || t("footer.contactEmail");
  const paymentNote = cx(s, "paymentNote", lang) || t("footer.paymentNote");
  const shippingNote = cx(s, "shippingNote", lang) || t("footer.shippingNote");
  const own = (field: string, key: string, vars?: Record<string, string | number>) =>
    s[field] ? <RichText text={cx(s, field, lang)} style={fieldSizeStyle(s, field)} /> : <Txt k={key} vars={vars} />;

  return (
    <footer data-font-area="footer" className="foot">
      <div className="foot-mark">
        <p className="foot-brand wordmark">
          <Txt k="footer.brand" />
          <Rays inner={0.7} reach={0.75} />
        </p>
        <p className="foot-tag font-serif">{own("tagline", "footer.tagline")}</p>
      </div>

      <div className="max-w-7xl mx-auto px-[1.35rem] pb-8">
        <div className="grid grid-cols-[0.8fr_1.2fr] md:grid-cols-[1.4fr_1fr_1.4fr] gap-x-6 gap-y-10">
          <p className="col-span-2 md:col-span-1 max-w-[34ch] text-base leading-relaxed text-[#D9CFB8]">{own("brandDescription", "footer.brandDescription")}</p>
          <div>
            <h2 className="font-serif text-xl text-[var(--gold-light)] mb-1"><Txt k="footer.navigate" /></h2>
            <ul>
              {LINKS.map(([label, href]) => (
                <li key={href}><Link href={href} className="inline-flex items-center min-h-11 text-base text-[#EDE6D4] hover:text-[var(--gold-light)] transition-colors"><Txt k={label} /></Link></li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="font-serif text-xl text-[var(--gold-light)] mb-1"><Txt k="footer.contact" /></h2>
            <ul className="text-base leading-relaxed text-[#D9CFB8]">
              {contactEmail && <li><a href={`mailto:${contactEmail}`} className="inline-flex items-center min-h-11 [overflow-wrap:anywhere] text-[#EDE6D4] hover:text-[var(--gold-light)] transition-colors">{contactEmail}</a></li>}
              {paymentNote && <li className="py-1.5">{own("paymentNote", "footer.paymentNote")}</li>}
              {shippingNote && <li className="py-1.5">{own("shippingNote", "footer.shippingNote")}</li>}
            </ul>
          </div>
        </div>
        <p className="mt-12 text-sm text-[#B5AA92]">{own("copyright", "footer.copyright", { year: new Date().getFullYear() })}</p>
      </div>
    </footer>
  );
}
