const lum = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * f((n >> 16) & 255) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255);
};

/**
 * A text colour chosen in the admin, but only when it can be read on the cream page. (White was picked for the
 * banner when its words were printed over the photo; on cream it would vanish.) Otherwise the default is used.
 * `paper`: what is behind the words when it isn't the cream page.
 * `contrast`: 3 is enough for large headings, small text needs 4.5.
 */
export function inkOnCream(color?: string, contrast = 3, paper = "#F5EFE2"): string | undefined {
  if (!color || !/^#[0-9a-f]{6}$/i.test(color)) return color || undefined;
  const p = lum(paper), c = lum(color);
  return (Math.max(p, c) + 0.05) / (Math.min(p, c) + 0.05) >= contrast ? color : undefined;
}

/** Dark or cream words, whichever is read best on this background colour. */
export function inkOn(bg: string): string {
  if (!/^#[0-9a-f]{6}$/i.test(bg)) return "#1C1711";
  const b = lum(bg);
  return (lum("#F5EFE2") + 0.05) / (b + 0.05) >= (b + 0.05) / (lum("#1C1711") + 0.05) ? "#F5EFE2" : "#1C1711";
}
