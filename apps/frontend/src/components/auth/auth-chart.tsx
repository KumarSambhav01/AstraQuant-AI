import { cn } from "@/lib/utils";

/** Decorative market-style line (illustration, not data). */
const LINE =
  "M0 168 C30 160 45 150 70 154 S110 132 140 126 S185 140 210 118 S255 92 280 100 S325 76 350 70 S395 84 420 58 S465 40 490 46 S540 26 560 22 L600 14";

/**
 * Animated SVG chart for the sign-in screens. The line "draws in" via a
 * brand-coloured curtain that scales away (transform only), the end point
 * pulses (opacity/scale) and the glow drifts. Reduced motion: shown complete.
 */
export function AuthChart({ id, className }: { id: string; className?: string }) {
  const fill = `auth-chart-fill-${id}`;
  const stroke = `auth-chart-stroke-${id}`;

  return (
    <div
      aria-hidden
      className={cn("chart-reveal pointer-events-none [--reveal-bg:var(--brand-deep)]", className)}
    >
      <svg viewBox="0 0 600 200" preserveAspectRatio="none" className="h-full w-full overflow-visible">
        <defs>
          <linearGradient id={fill} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="var(--highlight)" stopOpacity="0.35" />
            <stop offset="100%" stopColor="var(--highlight)" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={stroke} x1="0" x2="1" y1="0" y2="0">
            <stop offset="0%" stopColor="oklch(0.75 0.12 256)" />
            <stop offset="100%" stopColor="var(--highlight)" />
          </linearGradient>
        </defs>

        {[40, 90, 140, 190].map((y) => (
          <line key={y} x1="0" x2="600" y1={y} y2={y} stroke="white" strokeOpacity="0.08" vectorEffect="non-scaling-stroke" />
        ))}

        <path d={`${LINE} L600 200 L0 200 Z`} fill={`url(#${fill})`} />
        <path
          d={LINE}
          fill="none"
          stroke={`url(#${stroke})`}
          strokeWidth="2.5"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>

      {/* Live end point: a ring that pulses outward. */}
      <span className="absolute top-[7%] right-0 flex size-3 translate-x-1/2 -translate-y-1/2">
        <span className="absolute inset-0 animate-ping rounded-full bg-highlight opacity-60 motion-reduce:animate-none" />
        <span className="relative size-3 rounded-full bg-highlight ring-2 ring-white/70" />
      </span>
    </div>
  );
}
