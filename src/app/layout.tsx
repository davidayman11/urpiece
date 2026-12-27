import type { Metadata } from "next";
import "./globals.css";
import { getT } from "@/lib/texts/server";
import { getLang } from "@/lib/lang-server";
import { dirOf } from "@/lib/lang";
import { SITE_URL } from "@/lib/site-url";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  const title = t("site.title");
  return { metadataBase: new URL(SITE_URL), title: { default: title, template: `%s | ${title}` }, description: t("site.description") };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const lang = await getLang();
  return (
    <html lang={lang} dir={dirOf(lang)} className="h-full" data-scroll-behavior="smooth" /* a new page opens at its very top, without gliding there */>
      <head>
        {/* photos come from Cloudinary; the two fonts used above the fold are ours (see globals.css) */}
        <link rel="preconnect" href="https://res.cloudinary.com" />
        {lang === "en" && (
          <>
            <link rel="preload" href="/fonts/cormorant-garamond-latin-wght-normal.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
            <link rel="preload" href="/fonts/jost-latin-wght-normal.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
          </>
        )}
      </head>
      <body className="min-h-full flex flex-col antialiased">{children}</body>
    </html>
  );
}
