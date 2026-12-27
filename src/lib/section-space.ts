/**
 * The empty space above and below a section (Admin > Pages > Spacing). The sizes are in globals.css (.sec).
 * "auto" = `auto`, which is the normal space unless the section says otherwise.
 */
export function spaceClass(content: Record<string, string> | undefined, auto: "normal" | "compact" = "normal"): string {
  const v = content?.spacing;
  const space = v === "compact" || v === "spacious" || v === "normal" ? v : auto;
  return space === "normal" ? "sec" : `sec sec-${space}`;
}
