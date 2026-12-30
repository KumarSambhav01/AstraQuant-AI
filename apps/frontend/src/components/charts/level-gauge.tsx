import type { ReactNode } from "react";

import { cn } from "@/lib/utils";
import type { ConcentrationLevel } from "@/types/risk";

const TICKS = 41;
const CX = 110;
const CY = 108;

const LEVEL_COLOR: Record<ConcentrationLevel, string> = {
  low: "var(--primary)",
  medium: "var(--highlight)",
  high: "var(--destructive)",
};

const point = (angle: number, radius: number) => [
  (CX + radius * Math.cos(angle)).toFixed(2),
  (CY - radius * Math.sin(angle)).toFixed(2),
];

/**
 * Half-circle tick gauge on a linear 0–`max` scale. Ticks up to the value take
 * the level's colour; the value and level are always written in the middle.
 */
export function LevelGauge({
  value,
  max,
  level,
  label,
  children,
  className,
}: {
  value: number;
  max: number;
  level: ConcentrationLevel;
  /** Read by screen readers instead of the drawing. */
  label: string;
  children: ReactNode;
  className?: string;
}) {
  const filled = Math.max(0, Math.min(1, value / max)) * (TICKS - 1);

  return (
    <div className={cn("relative mx-auto w-full max-w-60", className)} role="img" aria-label={label}>
      <svg viewBox="0 0 220 116" className="w-full" aria-hidden>
        {Array.from({ length: TICKS }, (_, index) => {
          const angle = Math.PI - (index / (TICKS - 1)) * Math.PI;
          const [x1, y1] = point(angle, 78);
          const [x2, y2] = point(angle, 102);

          return (
            <line
              key={index}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              strokeWidth={4}
              strokeLinecap="round"
              stroke={index <= filled ? LEVEL_COLOR[level] : "var(--muted)"}
            />
          );
        })}
      </svg>
      <div className="absolute inset-x-0 bottom-0 flex flex-col items-center text-center">{children}</div>
    </div>
  );
}
