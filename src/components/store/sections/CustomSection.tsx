import RichText from "@/components/RichText";
import { fieldSizeStyle } from "@/lib/rich";
import Image from "next/image";
import Link from "next/link";
import { L } from "@/lib/localize";
import { getLang } from "@/lib/lang-server";
import FontScope from "@/components/store/sections/FontScope";
import CustomLists from "@/components/store/sections/CustomLists";
import SunHead from "@/components/store/SunHead";
import Rays from "@/components/store/Rays";
import { spaceClass } from "@/lib/section-space";
import { inkOnCream } from "@/lib/ink";

interface Props {
  content: Record<string, string>;
}

function parseFields(raw?: string): string[] {
  try { const v = JSON.parse(raw || "[]"); return Array.isArray(v) ? v : []; } catch { return []; }
}

export default async function CustomSection({ content }: Props) {
  const lang = await getLang();
  const fields = parseFields(content._fields);
  const has = (f: string) => fields.includes(f) && !!(f === "button" ? content.buttonText && content.buttonUrl : content[f]);
  const eyebrow = has("eyebrow") ? L(lang, content.eyebrow, content.eyebrow_ar) : "";
  const heading = has("heading") ? L(lang, content.heading, content.heading_ar) : "";
  // just a title above a list of products: the title's rays reach down to the cards
  const titleOnly = !["image", "subheading", "body", "quote", "button"].some(has) && !!(eyebrow || heading);
  const colors = { ...content, headingColor: content.headingColor || content.textColor || "" };
  const lists = await CustomLists({ content, fields, head: titleOnly ? <SunHead content={colors} eyebrow={eyebrow} heading={heading} /> : undefined });
  if (lists && titleOnly) {
    return (
      <FontScope content={content}>
        <section style={{ background: content.bgColor || "transparent" }} className={spaceClass(content)}>{lists}</section>
      </FontScope>
    );
  }
  const body = await CustomBody({ content });
  if (!lists) return <FontScope content={content}>{body}</FontScope>;
  return (
    <FontScope content={content}>
      {body}
      <section style={{ background: content.bgColor || "transparent" }} className={`${spaceClass(content)} sec-join`}>{lists}</section>
    </FontScope>
  );
}

async function CustomBody({ content }: Props) {
  const lang = await getLang();
  const fields = parseFields(content._fields);
  const layout = content._layout || "centered";
  // no colour chosen = the page's own background, so the section blends in
  const bg = content.bgColor || "transparent";
  const fg = (content.bgColor ? content.textColor : inkOnCream(content.textColor, 4.5)) || "#1C1711";

  const hasImage = fields.includes("image") && content.image;
  const isSplit = layout === "image-right" || layout === "image-left";
  const isFullImage = layout === "full-image";

  // Space above and below. "Automatic" keeps a section that is just a short line of text tight,
  // instead of a tall empty band.
  const onlyShortText =
    !hasImage &&
    !["eyebrow", "heading", "subheading", "quote", "button"].some((f) => fields.includes(f) && (content[f] || content[`${f}Text`])) &&
    !fields.some((f) => f.startsWith("list"));
  const pad = spaceClass(content, onlyShortText ? "compact" : "normal");

  // the rays around the title keep clear of the words right above and below it
  const textAbove = fields.includes("eyebrow") && !!content.eyebrow;
  const textBelow = ["subheading", "body", "quote", "button"].some((f) => fields.includes(f) && !!(content[f] || content[`${f}Text`]));

  const textBlock = (
    <div className="space-y-5">
      {fields.includes("eyebrow") && content.eyebrow && (
        <p className="eyebrow" style={{ color: isFullImage ? "#EBDDB4" : undefined }}>
          <RichText text={L(lang, content.eyebrow, content.eyebrow_ar)} style={fieldSizeStyle(content, "eyebrow")} />
        </p>
      )}
      {fields.includes("heading") && content.heading && (
        <h2 className="font-serif text-[2.6rem] md:text-[4.2rem] font-light leading-[1] tracking-[-0.015em]" style={{ color: isFullImage ? undefined : fg }}>
          <span className="relative inline-block max-w-full">
            <RichText text={L(lang, content.heading, content.heading_ar)} style={fieldSizeStyle(content, "heading")} />
            {layout !== "centered" && <Rays inner={0.85} reach={0.75} first={textAbove ? 30 : undefined} last={textBelow ? -30 : undefined} />}
          </span>
        </h2>
      )}
      {fields.includes("subheading") && content.subheading && (
        <p className="text-lg font-light" style={{ color: fg, opacity: 0.75 }}>
          <RichText text={L(lang, content.subheading, content.subheading_ar)} style={fieldSizeStyle(content, "subheading")} />
        </p>
      )}
      {fields.includes("body") && content.body && (
        <div className="space-y-4">
          {L(lang, content.body, content.body_ar)
            .split(/\n\n+/)
            .map((p, i) => (
              <p key={i} className="text-base leading-relaxed" style={{ color: fg, opacity: 0.88 }}>
                <RichText text={p} style={fieldSizeStyle(content, "body")} />
              </p>
            ))}
        </div>
      )}
      {fields.includes("quote") && content.quote && (
        <blockquote className="border-s-2 ps-4 italic text-base" style={{ borderColor: "#A8975E", color: fg, opacity: 0.75 }}>
          <RichText text={L(lang, content.quote, content.quote_ar)} style={fieldSizeStyle(content, "quote")} />
        </blockquote>
      )}
      {fields.includes("button") && content.buttonText && content.buttonUrl && (
        <Link
          href={content.buttonUrl}
          className="btn btn-rays"
        >
          <RichText text={L(lang, content.buttonText, content.buttonText_ar)} style={fieldSizeStyle(content, "buttonText")} />
        </Link>
      )}
    </div>
  );

  if (isFullImage && hasImage) {
    return (
      <section className="relative overflow-hidden" style={{ minHeight: 480 }}>
        <Image src={content.image} alt={content.heading || ""} fill sizes="100vw" className="object-cover" />
        <div className="absolute inset-0" style={{ background: "linear-gradient(to right, rgba(28,23,17,0.75) 0%, rgba(28,23,17,0.3) 100%)" }} />
        <div className="relative z-10 max-w-7xl mx-auto px-6 py-24 flex items-center min-h-[480px]">
          <div style={{ color: "#F5EFE2" }} className="max-w-lg">
            {textBlock}
          </div>
        </div>
      </section>
    );
  }

  if (isSplit) {
    const imgFirst = layout === "image-left";
    return (
      <section style={{ background: bg }} className={pad}>
        <div className={`max-w-7xl mx-auto px-6 grid md:grid-cols-2 gap-12 items-center ${imgFirst ? "" : "md:grid-flow-dense"}`}>
          {hasImage && (
            <div className={`relative aspect-[4/5] overflow-hidden rounded-sm ${imgFirst ? "" : "md:col-start-2"}`}>
              <Image src={content.image} alt={content.heading || ""} fill sizes="(min-width: 768px) 50vw, 100vw" className="object-cover" />
            </div>
          )}
          <div className={`space-y-6 ${imgFirst ? "" : "md:col-start-1"}`} style={{ color: fg }}>
            {textBlock}
          </div>
        </div>
      </section>
    );
  }

  // one short line of text (a note above the products): it starts where everything else on the page starts
  if (onlyShortText) return (
    <section style={{ background: bg }} className={pad}>
      <div className="max-w-7xl mx-auto px-[1.35rem]" style={{ color: fg }}><div className="max-w-[60ch]">{textBlock}</div></div>
    </section>
  );

  // Centered (default)
  return (
    <section style={{ background: bg }} className={pad}>
      <div className="max-w-3xl mx-auto px-6 text-center space-y-8" style={{ color: fg }}>
        {hasImage && (
          <div className="relative aspect-video max-w-xl mx-auto overflow-hidden rounded-sm">
            <Image src={content.image} alt={content.heading || ""} fill sizes="(min-width: 640px) 576px, 100vw" className="object-cover" />
          </div>
        )}
        {textBlock}
      </div>
    </section>
  );
}
