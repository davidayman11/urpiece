import { makeRays } from "@/lib/rays";

/** The logo's rays as a small sign between words. */
export default function Mark({ size = 14, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size * 0.72} height={size} viewBox="-3 -13 19 26" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" className={`shrink-0 ${className}`} aria-hidden="true">
      {makeRays(8, 4.5, 8.5).map((r, i) => <line key={i} {...r} />)}
    </svg>
  );
}
