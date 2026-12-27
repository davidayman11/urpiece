import RichText from "@/components/RichText";
import { fieldSizeStyle, stripRich } from "@/lib/rich";
import Image from "next/image";
import Link from "next/link";
import { getLang } from "@/lib/lang-server";
import { cx } from "@/lib/localize";
import { spaceClass } from "@/lib/section-space";
import { inkOnCream } from "@/lib/ink";

interface Props {
  content: Record<string, string>;
}

export default async function BannerSection({ content }: Props) {
  const lang = await getLang();
  const heading = cx(content, "heading", lang);
  const eyebrow = cx(content, "eyebrow", lang);
  const body = cx(content, "body", lang);
  const buttonText = cx(content, "buttonText", lang);
  return (
    <section data-font-area="banner" className={spaceClass(content)}>
      {content.image && (
        <div className="relative aspect-[4/3] md:aspect-[21/9] overflow-hidden bg-[var(--cream-dark)]">
          <Image src={content.image} alt={stripRich(heading)} fill sizes="100vw" className="object-cover" />
        </div>
      )}
      <div className="max-w-7xl mx-auto px-[1.35rem] pt-10 md:pt-14 grid md:grid-cols-[1.4fr_1fr] gap-x-16 gap-y-6 items-end">
        <div>
          {eyebrow && <p className="eyebrow mb-3" style={{ color: inkOnCream(content.eyebrowColor) }}><RichText text={eyebrow} style={fieldSizeStyle(content, "eyebrow")} /></p>}
          <h2 className="font-serif sun-title !text-[clamp(2.7rem,6.4vw,6rem)] max-w-[88%]" style={{ color: inkOnCream(content.headingColor) }}>
            {heading.split("\n").map((line, i) => <span key={i} className="block"><RichText text={line} style={fieldSizeStyle(content, "heading")} /></span>)}
          </h2>
        </div>
        <div>
          {body && <p className="text-base md:text-lg text-[var(--dark-muted)] max-w-[44ch] leading-relaxed whitespace-pre-line"><RichText text={body} style={fieldSizeStyle(content, "body")} /></p>}
          {buttonText && content.buttonUrl && <Link href={content.buttonUrl} className="btn btn-rays mt-7"><RichText text={buttonText} style={fieldSizeStyle(content, "buttonText")} /></Link>}
        </div>
      </div>
    </section>
  );
}
