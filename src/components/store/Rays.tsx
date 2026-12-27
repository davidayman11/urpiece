import { makeRays } from "@/lib/rays";

interface Props {
  /** one ray per item; 8 or fewer draws the UrPiece mark */
  count?: number;
  /** how many of them are lit (default: all) */
  lit?: number;
  /** distance from the centre to the start of the rays, and their longest length, in em */
  inner?: number;
  reach?: number;
  /** the angle of the last ray (-82 = the mark, -30 leaves room for text under it) */
  last?: number;
  /** the angle of the first one (113 = the mark, 30 leaves room for text above it) */
  first?: number;
  /** all the way round instead of the opening of the mark */
  full?: boolean;
  /** "load" = grow when the page opens, "view" = grow as they scroll into view, "none" = just there */
  grow?: "load" | "view" | "none";
  /** "word" sits at the end of the text around it; "center" fills its own box */
  place?: "word" | "center";
  className?: string;
}

/** The rays of the logo. Decoration only: whatever they count is always written as text too. */
export default function Rays({ count = 8, lit, inner = 0.75, reach = 0.8, full = false, last, first, grow = "view", place = "word", className = "" }: Props) {
  const rays = makeRays(count, inner, reach, full, last, first);
  const on = lit ?? rays.length;
  const R = Math.round((inner + reach) * 1000) / 1000;
  const groups = rays.length > 8 ? 5 : rays.length;
  return (
    <svg
      aria-hidden="true"
      viewBox={`${-R} ${-R} ${R * 2} ${R * 2}`}
      className={`rays rays-${place} rays-${grow} ${className}`}
      style={{ "--R": R } as React.CSSProperties}
    >
      {Array.from({ length: groups }, (_, g) => (
        <g key={g} style={{ "--g": g } as React.CSSProperties}>
          {rays.map((r, i) => (i % groups === g ? <line key={i} {...r} className={i < on ? undefined : "pale"} /> : null))}
        </g>
      ))}
    </svg>
  );
}
