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

export default async function EditorialSection({ content }: Props) {
  const lang = await getLang();
  const heading = cx(content, "heading", lang);
  const eyebrow = cx(content, "eyebrow", lang);
  const body = cx(content, "body", lang);
  const buttonText = cx(content, "buttonText", lang);
  const imageRight = content.imagePosition !== "left";

  return (
    <section data-font-area="editorial" className={spaceClass(content)}>
      <div className={`max-w-7xl mx-auto grid md:grid-cols-2 items-center gap-8 md:gap-16 ${imageRight ? "" : "md:[&>:first-child]:order-2"}`}>
        <div className="relative aspect-[4/5] overflow-hidden bg-[var(--cream-dark)]">
          {content.image && <Image src={content.image} alt={stripRich(heading)} fill sizes="(min-width: 768px) 50vw, 100vw" className="object-cover" />}
        </div>
        <div className="px-[1.35rem]">
          {eyebrow && <p className="eyebrow mb-3" style={{ color: inkOnCream(content.eyebrowColor) }}><RichText text={eyebrow} style={fieldSizeStyle(content, "eyebrow")} /></p>}
          <h2 className="font-serif sun-title sun-title-long w-fit max-w-[86%] !text-[clamp(2.6rem,5vw,4.8rem)]" style={{ color: inkOnCream(content.headingColor) }}>
            <span className="relative">
              {heading.split("\n").map((line, i, all) => (
                <span key={i}><RichText text={line} style={fieldSizeStyle(content, "heading")} />{i < all.length - 1 && <br />}</span>
              ))}
            </span>
          </h2>
          {body && <p className="mt-6 text-base md:text-lg text-[var(--dark-muted)] leading-relaxed max-w-[44ch] whitespace-pre-line"><RichText text={body} style={fieldSizeStyle(content, "body")} /></p>}
          {buttonText && content.buttonUrl && <Link href={content.buttonUrl} className="btn btn-rays mt-8"><RichText text={buttonText} style={fieldSizeStyle(content, "buttonText")} /></Link>}
        </div>
      </div>
    </section>
  );
}
