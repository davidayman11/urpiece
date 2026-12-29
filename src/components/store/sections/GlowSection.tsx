import GlowSpinner from "@/components/store/glow/GlowSpinner";
import { glowTypes, loadGlow } from "@/lib/glow/server";
import { PIECE_COUNTS, poolFilled } from "@/lib/glow/settings";
import { getLang } from "@/lib/lang-server";
import { L } from "@/lib/localize";
import { formatText } from "@/lib/texts";
import { spaceClass } from "@/lib/section-space";

/** "Spin Your Glow". Everything about it is in Admin > Spin Your Glow; it is only on the site while it is turned on there. */
export default async function GlowSection({ content }: { content: Record<string, string> }) {
  const s = await loadGlow();
  const pieces = PIECE_COUNTS.filter((n) => poolFilled(s.pools[n]));
  if (!s.on || pieces.length === 0) return null;
  const [lang, types] = await Promise.all([getLang(), glowTypes(s)]);
  return (
    <section data-font-area="glow" id="spin-your-glow" className={`glow ${spaceClass(content)}`} style={{ background: content.bgColor || undefined }}>
      <GlowSpinner
        title={L(lang, s.title, s.titleAr)}
        subtitle={formatText(L(lang, s.subtitle, s.subtitleAr), { n: s.choices })}
        limit={s.limit}
        celebrate={L(lang, s.celebrate, s.celebrateAr)}
        pack={s.pack}
        pieces={pieces}
        types={types}
        range={s.range}
      />
    </section>
  );
}
