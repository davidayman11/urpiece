import PageSections from "@/components/store/sections/PageSections";
import { prisma } from "@/lib/prisma";
import Rays from "@/components/store/Rays";
import { pageMeta } from "@/lib/seo";
import { sharePhoto } from "@/lib/share-photo";
import BundleCard from "@/components/store/BundleCard";
import { bundleInclude } from "@/lib/bundle-include";
import type { BundleView } from "@/lib/bundles";
import { getT } from "@/lib/texts/server";

import { Txt } from "@/components/store/TextsProvider";
export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return pageMeta({ title: t("bundle.list.metaTitle"), description: `${t("bundle.list.title")}: ${t("bundle.list.subtitle")}`, path: "/bundles", image: await sharePhoto() });
}

export default async function BundlesPage() {
  const bundles = (await prisma.bundle.findMany({
    where: { isActive: true },
    include: bundleInclude,
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
  })) as unknown as BundleView[];

  return (
    <div data-font-area="bundles" className="pb-20 md:pb-28 min-h-screen">
      <header className="page-head" style={{ "--sun": 0.5 } as React.CSSProperties}>
        <h1 className="font-serif page-title">
          <span className="relative"><Txt k="bundle.list.title" />{bundles.length > 0 && <Rays count={bundles.length} grow="load" last={-34} inner={0.78} reach={0.95} />}</span>
        </h1>
        <p className="mt-5 text-base md:text-lg text-[var(--dark-muted)] max-w-[44ch]"><Txt k="bundle.list.subtitle" /></p>
      </header>
      <PageSections page="bundles" position="top" />
      <div className="max-w-7xl mx-auto px-[1.35rem]">
        {bundles.length === 0 ? (
          <p className="text-base text-[var(--dark-muted)] py-16"><Txt k="bundle.list.empty" /></p>
        ) : (
          <div className="shop-grid">{bundles.map((b, i) => <BundleCard key={b.id} bundle={b} page first={i < 2} />)}</div>
        )}
      </div>
      <PageSections page="bundles" position="bottom" />
    </div>
  );
}
