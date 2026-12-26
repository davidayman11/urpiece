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

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const [t, lang, section] = await Promise.all([getT(), getLang(), loadMainSection("about", "about")]);
  const c = section ? parseJson<Record<string, string>>(section.content, {}) : {};
  return pageMeta({ title: t("about.metaTitle"), description: cx(c, "body", lang) || t("site.description"), path: "/about", image: await sharePhoto() });
}

export default async function AboutPage() {
  const section = await loadMainSection("about", "about");
  const lang = await getLang();
  const c = section ? parseJson<Record<string, string>>(section.content, {}) : {};

  const eyebrow = cx(c, "eyebrow", lang) || "Our Story";
  const heading = cx(c, "heading", lang) || "About UrPiece";
  const paragraphs = (cx(c, "body", lang) || "UrPiece was born from a belief that every woman deserves pieces that reflect her inner radiance.\n\nEach piece in our collection is chosen with care — for quality, craftsmanship, and the feeling it gives when you wear it.\n\nWe're committed to making premium pieces accessible, with a personal shopping experience and careful attention to every order.").split(/\n\n+/);
  const quote = cx(c, "quote", lang) || "";

  return (
    <div data-font-area="about" className="pb-20 md:pb-28 min-h-screen">
      <PageSections page="about" position="top" />
      <FontScope content={c}>
        <div className={quote ? "about-grid" : ""}>
        <header className="page-head">
          {eyebrow && <p className="eyebrow mb-3" style={{ color: inkOnCream(c.eyebrowColor) }}><RichText text={eyebrow} style={fieldSizeStyle(c, "eyebrow")} /></p>}
          {heading && (
            <h1 className={`font-serif page-title ${heading.length > 18 ? "page-title-long" : ""}`} style={{ color: inkOnCream(c.headingColor) }}>
              <span className="relative"><RichText text={heading} style={fieldSizeStyle(c, "heading")} /></span>
            </h1>
          )}
        </header>
        <div className="about-text">
          <div className="space-y-6 text-[1.08rem] md:text-[1.12rem] text-[var(--dark-muted)] leading-[1.7] max-w-[58ch]">
            {paragraphs.map((p, i) => (
              <p key={i} className={i === 0 ? "font-serif font-normal text-[1.65rem] md:text-[2rem] leading-[1.22] text-[var(--dark)]" : undefined}><RichText text={p} style={fieldSizeStyle(c, "body")} /></p>
            ))}
          </div>
        </div>
        {quote && (
          <figure className="sundial">
            <Rays count={36} full place="center" grow="view" inner={0.72} reach={0.28} />
            <span className="sundial-hand" aria-hidden="true" />
            <blockquote className="font-serif"><RichText text={quote.replace(/^["“”\s]+|["“”\s]+$/g, "")} style={fieldSizeStyle(c, "quote")} /></blockquote>
          </figure>
        )}
        </div>
      </FontScope>
      <SectionLists section={section} />
      <PageSections page="about" position="bottom" />
    </div>
  );
}
