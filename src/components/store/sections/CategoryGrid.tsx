import RichText from "@/components/RichText";
import { fieldSizeStyle } from "@/lib/rich";
import Link from "next/link";
import type { Category } from "@prisma/client";
import { getLang } from "@/lib/lang-server";
import { cx } from "@/lib/localize";
import SunRow from "@/components/store/sections/SunRow";
import { spaceClass } from "@/lib/section-space";
import SunHead from "@/components/store/SunHead";
import CategoryDoor from "@/components/store/CategoryDoor";

interface Props {
  categories: Category[];
  content?: Record<string, string>;
}

export default async function CategoryGrid({ categories, content = {} }: Props) {
  if (categories.length === 0) return null;
  const lang = await getLang();
  const eyebrow = cx(content, "eyebrow", lang) || "Collections";
  const heading = cx(content, "heading", lang) || "Shop by Category";
  const linkText = cx(content, "linkText", lang) || "All Pieces";
  // "grid" = all shown together on a phone too, "scroll" = swipe on a phone, "auto" = also moves by itself.
  // On a computer up to 12 categories stand side by side as narrow doors.
  const mode = content.layoutMode === "scroll" || content.layoutMode === "auto" ? content.layoutMode : "grid";
  const layout = mode === "grid" ? "grid" : categories.length <= 12 && categories.length >= 4 ? "slits" : "row";

  return (
    <section data-font-area="categories" className={spaceClass(content)}>
      <SunRow
        layout={layout}
        auto={mode === "auto"}
        seconds={Math.min(30, Math.max(1, Number(content.scrollSeconds) || 4))}
        head={<SunHead content={content} eyebrow={eyebrow} heading={heading} />}
        more={linkText ? <Link href="/shop" className="ray-link"><RichText text={linkText} style={fieldSizeStyle(content, "linkText")} /></Link> : undefined}
      >
        {categories.map((c) => <div key={c.id} data-ray><CategoryDoor category={c} lang={lang} /></div>)}
      </SunRow>
    </section>
  );
}
