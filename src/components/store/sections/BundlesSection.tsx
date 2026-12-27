import RichText from "@/components/RichText";
import { fieldSizeStyle } from "@/lib/rich";
import Link from "next/link";
import { getLang } from "@/lib/lang-server";
import { cx } from "@/lib/localize";
import BundleCard from "@/components/store/BundleCard";
import SunRow from "@/components/store/sections/SunRow";
import { spaceClass } from "@/lib/section-space";
import SunHead from "@/components/store/SunHead";
import type { BundleView } from "@/lib/bundles";

export default async function BundlesSection({ bundles, content = {} }: { bundles: BundleView[]; content?: Record<string, string> }) {
  if (bundles.length === 0) return null;
  const lang = await getLang();
  const pick = (f: string, d: string) => (content[f] === undefined ? d : cx(content, f, lang));
  const eyebrow = pick("eyebrow", "Better together");
  const heading = pick("heading", "Bundles");
  const linkText = pick("linkText", "All bundles");
  const pair = bundles.length === 2;
  return (
    <section data-font-area="bundles" className={spaceClass(content)}>
      <SunRow
        layout="grid"
        className={pair ? "is-pair" : ""}
        head={<SunHead content={content} eyebrow={eyebrow} heading={heading} />}
        more={linkText ? <Link href="/bundles" className="ray-link"><RichText text={linkText} style={fieldSizeStyle(content, "linkText")} /></Link> : undefined}
      >
        {bundles.map((b) => <div key={b.id} data-ray><BundleCard bundle={b} wide={pair} /></div>)}
      </SunRow>
    </section>
  );
}
