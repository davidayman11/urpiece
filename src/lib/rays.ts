/**
 * The rays of the UrPiece mark, traced from the sticker on the gift box: eight fine lines of uneven
 * length that open from the END of the word. Angles are in degrees, counter-clockwise from the reading
 * direction (0 = straight on after the word, 90 = up). Arabic mirrors them.
 */
export const MARK_ANGLES = [113, 83, 51, 22, -4, -26, -49, -82];
export const MARK_LENGTHS = [0.88, 0.8, 0.82, 0.95, 1, 0.98, 0.94, 0.86];

const FIRST = MARK_ANGLES[0];
const LAST = MARK_ANGLES[7];
const UNEVEN = [1, 0.62, 0.84, 0.55, 0.93, 0.7, 0.6, 0.88, 0.52, 0.78, 0.97, 0.66];

export interface Ray { x1: number; y1: number; x2: number; y2: number }

const at = (deg: number, from: number, to: number): Ray => {
  const a = (deg * Math.PI) / 180;
  const n = (v: number) => Math.round(v * 1000) / 1000;
  return { x1: n(Math.cos(a) * from), y1: n(-Math.sin(a) * from), x2: n(Math.cos(a) * to), y2: n(-Math.sin(a) * to) };
};

/**
 * `count` rays around a point, one per thing counted. Up to 8 = the mark itself; more = the same opening,
 * filled in. Extra rays start further out, so 135 of them stay fine lines instead of a solid patch.
 */
export function makeRays(count: number, inner: number, reach: number, full = false, last = LAST, first = FIRST): Ray[] {
  const n = Math.max(1, Math.round(count));
  // up to a dozen are read as a count, so they stay close in length; more than that are as uneven as the logo
  const least = n > 16 ? 0.36 : 0.72;
  if (full) return Array.from({ length: n }, (_, i) => at(90 - (i * 360) / n, inner, inner + reach * (least + (1 - least) * (UNEVEN[(i * 5 + (n > 16 ? (i >> 2) : 0)) % 12]))));
  if (n <= 8) return MARK_ANGLES.map((a, i) => at(a, inner, inner + reach * MARK_LENGTHS[i])).filter((_, i) => MARK_ANGLES[i] >= last && MARK_ANGLES[i] <= first);
  return Array.from({ length: n }, (_, i) => {
    const deg = first + ((last - first) * i) / (n - 1);
    // how many rays share the inner edge depends on how many there are
    const level = n <= 24 ? 0 : i % 8 === 0 ? 0 : i % 4 === 0 ? 1 : i % 2 === 0 ? 2 : 3;
    return at(deg, inner + reach * [0, 0.16, 0.3, 0.46][level], inner + reach * (0.55 + 0.45 * UNEVEN[(i * 7) % 12]));
  });
}
