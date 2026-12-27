import RichText from "@/components/RichText";
import { fieldSizeStyle, stripRich } from "@/lib/rich";
import Link from "next/link";
import HeroPhoto from "@/components/store/HeroPhoto";
import Rays from "@/components/store/Rays";
import { getT } from "@/lib/texts/server";
import { getLang } from "@/lib/lang-server";
import { cx } from "@/lib/localize";
import { inkOnCream } from "@/lib/ink";

interface Props {
  content: Record<string, string>;
}

// Banner height is chosen in the admin (Pages & Sections > Hero): photo height on a phone / whole banner on a computer.
// The next section always peeks in at the bottom, which shows visitors there is more to scroll to.
const HEIGHTS: Record<string, [string, string]> = {
  full: ["56svh", "calc(100svh - 60px - var(--announce-h, 0px))"],
  tall: ["52svh", "84svh"],
  medium: ["46svh", "74svh"],
  compact: ["36svh", "58svh"],
};
// the whole banner on a phone when the picture is behind the words
const FULL_PHONE: Record<string, string> = { full: "calc(100svh - 60px - var(--announce-h, 0px))", tall: "86svh", medium: "76svh", compact: "60svh" };

/**
 * The picture fills the banner behind the words (a soft shade keeps them readable on any picture), or, when that is
 * chosen in the admin, stands next to them: the words on cream and the photo left clean.
 */
export default async function HeroSection({ content }: Props) {
  const [t, lang] = await Promise.all([getT(), getLang()]);
  const lines = cx(content, "heading", lang).split("\n").map((l) => l.trim()).filter(Boolean);
  const tagline = cx(content, "tagline", lang);
  const subheading = cx(content, "subheading", lang);
  const buttonText = cx(content, "buttonText", lang);
  const secondaryText = cx(content, "secondaryText", lang);
  const [phone, desktop] = HEIGHTS[content.height] || HEIGHTS.medium;
  const full = !!content.image && content.imageLayout !== "beside";
  const onDark = full && content.imageTone === "light";
  const paper = onDark ? "#1C1711" : "#F5EFE2";
  // the heading is sized so its longest line fits, whatever is typed (very long lines wrap instead of shrinking)
  const longest = Math.min(16, Math.max(8, ...lines.map((l) => stripRich(l).length)));
  const plain = (s: string) => stripRich(s).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  // the tagline is skipped when it only repeats the heading
  const showTagline = tagline && plain(tagline) !== plain(lines.join(" "));

  // a picture that says it all by itself: no words, so no shade over it either
  const hasText = !!(showTagline || lines.length || subheading);
  const hasWords = hasText || !!(buttonText || secondaryText) || !full;

  return (
    <section
      data-font-area="hero"
      className={`hero ${full ? "hero-full" : ""} ${onDark ? "is-dark" : ""} ${full && !hasText ? "only-buttons" : ""}`}
      style={{ "--hero-m": full ? FULL_PHONE[content.height] || FULL_PHONE.medium : phone, "--hero-d": desktop, "--len": longest } as React.CSSProperties}
    >
      <div className="hero-grid" style={content.image ? undefined : { display: "block" }}>
        {hasWords && <div className="hero-copy">
          {showTagline && (
            <p className="eyebrow mb-3" style={{ color: inkOnCream(content.taglineColor, 3, paper) }}>
              <RichText text={tagline} style={fieldSizeStyle(content, "tagline")} />
            </p>
          )}
          {lines.length > 0 && (
            <h1 className="font-serif hero-title" style={{ color: inkOnCream(content.headingColor, 3, paper) }}>
              {lines.map((line, i) => (
                <span key={i} className="block"><RichText text={line} style={fieldSizeStyle(content, "heading")} /></span>
              ))}
              <Rays grow="load" inner={0.3 + lines.length * 0.5} reach={1.2} />
            </h1>
          )}
          {subheading && (
            <p className="mt-6 max-w-[38ch] text-base md:text-lg text-[var(--dark-muted)] leading-relaxed">
              <RichText text={subheading} style={fieldSizeStyle(content, "subheading")} />
            </p>
          )}
          {(buttonText || secondaryText) && (
            <div className="hero-actions">
              {buttonText && (
                <Link href={content.buttonUrl || "/shop"} className="btn btn-rays">
                  <RichText text={buttonText} style={fieldSizeStyle(content, "buttonText")} />
                </Link>
              )}
              {secondaryText && (
                <Link href={content.secondaryUrl || "/about"} className="ray-link">
                  <RichText text={secondaryText} style={fieldSizeStyle(content, "secondaryText")} />
                </Link>
              )}
            </div>
          )}
        </div>}
        {content.image && (
          <div className="hero-photo">
            <HeroPhoto src={content.image} phoneSrc={content.imagePhone} full={full} alt={t("home.hero.imageAlt")} cloud={process.env.CLOUDINARY_CLOUD_NAME} />
          </div>
        )}
      </div>
    </section>
  );
}
