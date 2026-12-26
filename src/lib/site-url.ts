/** Public address of the site, for links search engines and social apps need in full. */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "https://urpiece.vercel.app")
).replace(/\/$/, "");

/** JSON for a <script type="application/ld+json"> tag ("<" is escaped so text from the admin can never close the tag). */
export const jsonLd = (data: unknown) => ({ __html: JSON.stringify(data).replace(/</g, "\\u003c") });
