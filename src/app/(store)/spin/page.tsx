import Link from "next/link";
import Rays from "@/components/store/Rays";
import GlowSection from "@/components/store/sections/GlowSection";
import { Txt } from "@/components/store/TextsProvider";
import { loadGlow } from "@/lib/glow/server";
import { glowOpen } from "@/lib/glow/settings";
import { getLang } from "@/lib/lang-server";
import { L } from "@/lib/localize";
import { pageMeta } from "@/lib/seo";
import { sharePhoto } from "@/lib/share-photo";
import { formatText } from "@/lib/texts";
import { getT } from "@/lib/texts/server";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const [s, lang, t, photo] = await Promise.all([loadGlow(), getLang(), getT(), sharePhoto()]);
  const open = glowOpen(s);
  return {
    ...pageMeta({
      title: L(lang, s.title, s.titleAr), path: "/spin", image: photo || s.pack.image,
      description: open ? formatText(L(lang, s.subtitle, s.subtitleAr), { n: s.choices }) : t("glow.closed.text"),
    }),
    // nothing to find here for search engines while it is turned off
    ...(open ? {} : { robots: { index: false } }),
  };
}

/** Spin Your Glow on a page of its own, so its link can be shared. It works wherever the section is or isn't on the other pages. */
export default async function SpinPage() {
  if (glowOpen(await loadGlow())) return <div><GlowSection content={{}} page /></div>;
  return (
    <div data-font-area="glow" className="min-h-[78svh] pt-[60px] px-[1.35rem] flex items-center">
      <div className="max-w-7xl w-full mx-auto">
        <h1 className="font-serif page-title max-w-[14ch]"><span className="relative"><Txt k="glow.closed.title" /><Rays grow="load" lit={7} inner={1.02} reach={0.8} last={-30} /></span></h1>
        <p className="mt-6 text-base md:text-lg text-[var(--dark-muted)] max-w-[40ch]"><Txt k="glow.closed.text" /></p>
        <Link href="/shop" className="btn btn-rays mt-8"><Txt k="notFound.button" /></Link>
      </div>
    </div>
  );
}
