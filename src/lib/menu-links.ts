/** One link under "Collections" in the phone menu (Admin > Pages > Site Settings). An empty text = the collection's own name. */
export interface MenuLink { url: string; label: string; label_ar: string }

/** The saved list, or null when the admin has not changed it yet. */
export function parseMenuLinks(raw?: string): MenuLink[] | null {
  if (raw === undefined) return null;
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v.map((x) => ({ url: String(x?.url || ""), label: String(x?.label || ""), label_ar: String(x?.label_ar || "") })) : null;
  } catch { return null; }
}
