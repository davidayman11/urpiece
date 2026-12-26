/** A colour for an option called "Gold", "Silver&Pink", "ذهبي"…: shown while its photo loads, or when it has none. */
const COLOR_MAP: Record<string, string> = {
  gold: "#C9A227", golden: "#C9A227", ذهبي: "#C9A227",
  silver: "#A8A9AD", فضي: "#A8A9AD",
  "rose gold": "#B76E79", rosegold: "#B76E79", "روز جولد": "#B76E79", rose: "#B76E79",
  black: "#1a1a1a", أسود: "#1a1a1a",
  white: "#f0ede6", أبيض: "#f0ede6",
  red: "#c0392b", أحمر: "#c0392b",
  blue: "#2980b9", أزرق: "#2980b9",
  green: "#27ae60", أخضر: "#27ae60",
  pink: "#e91e8c", وردي: "#e91e8c",
  purple: "#8e44ad", بنفسجي: "#8e44ad",
  brown: "#7f5539", بني: "#7f5539",
  beige: "#c8a882", بيج: "#c8a882",
  copper: "#b87333", نحاسي: "#b87333",
  bronze: "#cd7f32", navy: "#1e3a5f",
  cream: "#f5f0e8", yellow: "#f1c40f", أصفر: "#f1c40f",
  orange: "#e67e22", برتقالي: "#e67e22",
  turquoise: "#1abc9c", فيروزي: "#1abc9c",
  champagne: "#f7e7ce", platinum: "#e5e4e2",
  maroon: "#800000", gray: "#808080", grey: "#808080", رمادي: "#808080",
};

export function getColor(name: string): string | null {
  const lower = (name || "").toLowerCase().trim();
  if (COLOR_MAP[lower]) return COLOR_MAP[lower];
  for (const [key, val] of Object.entries(COLOR_MAP)) {
    if (lower.includes(key)) return val;
  }
  return null;
}
