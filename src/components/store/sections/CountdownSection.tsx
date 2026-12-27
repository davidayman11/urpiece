import Link from "next/link";
import RichText from "@/components/RichText";
import Countdown from "@/components/store/Countdown";
import { countdownState } from "@/lib/countdown";
import { fieldSizeStyle } from "@/lib/rich";
import { getLang } from "@/lib/lang-server";
import { cx } from "@/lib/localize";
import { spaceClass } from "@/lib/section-space";
import { inkOn } from "@/lib/ink";

/** A countdown to a date or to the end of a discount. It can go on any page; it leaves by itself when the time is up. */
export default async function CountdownSection({ content }: { content: Record<string, string> }) {
  const state = await countdownState(content);
  if (!state) return null;
  const lang = await getLang();
  const done = state.show === "done";
  const bg = content.bgColor || "#1C1711";
  const ink = content.textColor || inkOn(bg);
  const eyebrow = done ? "" : cx(content, "eyebrow", lang);
  const heading = done ? cx(content, "doneText", lang) : cx(content, "heading", lang);
  const headingField = done ? "doneText" : "heading";
  const body = done ? "" : cx(content, "body", lang);
  const button = content.buttonUrl ? cx(content, "buttonText", lang) : "";
  const words = !!(eyebrow || heading || body || button);

  return (
    <section
      data-font-area="countdown"
      className={`count ${spaceClass(content)} ${words && !done ? "has-words" : ""}`}
      style={{ background: bg, color: ink, "--count-rays": content.raysColor || undefined } as React.CSSProperties}
    >
      <div className="count-in">
        {words && (
          <div className="count-words">
            {eyebrow && <p className="count-eyebrow"><RichText text={eyebrow} style={fieldSizeStyle(content, "eyebrow")} /></p>}
            {heading && (
              <h2 className="font-serif count-title">
                {heading.split("\n").map((line, i) => <span key={i} className="block"><RichText text={line} style={fieldSizeStyle(content, headingField)} /></span>)}
              </h2>
            )}
            {body && <p className="count-body"><RichText text={body} style={fieldSizeStyle(content, "body")} /></p>}
            {button && <Link href={content.buttonUrl} className="btn btn-rays count-btn"><RichText text={button} style={fieldSizeStyle(content, "buttonText")} /></Link>}
          </div>
        )}
        {!done && <Countdown end={state.end} now={state.now} />}
      </div>
    </section>
  );
}
