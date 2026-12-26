import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * A small line illustration (inline SVG, brand colours, no image files):
 * a soft blob, an orbit, two floating cards and sparkles around the icon.
 * Decorative only. Used by empty states and the tour.
 */
export function SpotIllustration({
  icon: Icon,
  className,
  compact = false,
}: {
  icon: LucideIcon;
  className?: string;
  compact?: boolean;
}) {
  return (
    <div aria-hidden className={cn("relative shrink-0", compact ? "h-16 w-[5.5rem]" : "h-20 w-28", className)}>
      <svg viewBox="0 0 112 80" className="absolute inset-0 size-full overflow-visible" fill="none">
        <path
          d="M20 46c-6-16 6-32 26-34s38 2 46 16-2 34-22 38-44-4-50-20Z"
          className="fill-primary/8"
        />
        <ellipse cx="56" cy="42" rx="44" ry="17" className="stroke-primary/25" strokeWidth="1" strokeDasharray="2 4" />
        <g className="illustration-float">
          <rect x="8" y="16" width="22" height="15" rx="4" className="fill-card stroke-primary/30" strokeWidth="1.2" transform="rotate(-10 19 23)" />
          <path d="M12 22.5h10M12 26h6" className="stroke-primary/40" strokeWidth="1.4" strokeLinecap="round" transform="rotate(-10 19 23)" />
        </g>
        <g className="illustration-float" style={{ animationDelay: "-2s" }}>
          <rect x="82" y="44" width="22" height="15" rx="4" className="fill-card stroke-primary/30" strokeWidth="1.2" transform="rotate(8 93 51)" />
          <path d="M86 54l4-4 3 2 6-5" className="stroke-gain" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" transform="rotate(8 93 51)" />
        </g>
        <path d="M92 12v6M89 15h6" className="stroke-highlight" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M16 62v4M14 64h4" className="stroke-highlight" strokeWidth="1.4" strokeLinecap="round" />
        <circle cx="100" cy="30" r="1.6" className="fill-primary/40" />
        <circle cx="26" cy="52" r="1.3" className="fill-primary/40" />
      </svg>
      <div
        className={cn(
          "absolute top-1/2 left-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-2xl bg-primary/10 text-primary ring-1 ring-primary/20 backdrop-blur-[1px]",
          compact ? "size-10" : "size-12",
        )}
      >
        <Icon className="size-5" />
      </div>
    </div>
  );
}
