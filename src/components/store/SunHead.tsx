import RichText from "@/components/RichText";
import { fieldSizeStyle, stripRich } from "@/lib/rich";

interface Props {
  content?: Record<string, string>;
  eyebrow?: string;
  heading?: string;
  /** names of the fields in the admin, so the size chosen there is used */
  as?: "h1" | "h2" | "h3";
}

/**
 * The heading of a section. SunRow draws the rays from its last word to the cards under it.
 * Where it stands (start, middle or end of the line) comes from --sun, set by the page.
 */
export default function SunHead({ content = {}, eyebrow, heading, as: H = "h2" }: Props) {
  if (!eyebrow && !heading) return null;
  const len = stripRich(heading || "").length;
  return (
    <div className="sun-head">
      <div className="sun-head-in">
        {eyebrow && (
          <p className="eyebrow" style={{ color: content.eyebrowColor || undefined }}>
            <RichText text={eyebrow} style={fieldSizeStyle(content, "eyebrow")} />
          </p>
        )}
        {heading && (
          <H className={`font-serif sun-title ${len > 24 ? "sun-title-long" : ""}`} style={{ color: content.headingColor || undefined }}>
            <span data-sun-word><RichText text={heading.trim().replace(/\s+([!?.,…]+)$/u, "\u00A0$1")} style={fieldSizeStyle(content, "heading")} /></span>
          </H>
        )}
      </div>
    </div>
  );
}
