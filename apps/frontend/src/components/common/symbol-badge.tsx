import type { CSSProperties } from "react";

import { cn } from "@/lib/utils";

/**
 * Hues for the badges, spread around the wheel. Each is used with a pale
 * tint + deep text in light mode and a deep tint + pale text in dark mode,
 * which keeps the initials at AA contrast for every hue.
 */
const HUES = [256, 200, 160, 135, 75, 40, 15, 340, 300, 280] as const;

/** Stable per symbol: the same ticker always gets the same colour. */
function hueFor(symbol: string): number {
  let hash = 0;

  for (const char of symbol.toUpperCase()) {
    hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  }

  return HUES[hash % HUES.length];
}

/** "AAPL" → "AA", "RELIANCE.NS" → "RE", "^NSEI" → "NS", "F" → "F". */
export function symbolInitials(symbol: string): string {
  const base = symbol.toUpperCase().replace(/^\^/, "").split(".")[0];
  const letters = base.replace(/[^A-Z0-9&]/g, "");

  return (letters || symbol).slice(0, 2);
}

const SIZES = {
  sm: "size-8 rounded-lg text-[11px]",
  md: "size-10 rounded-xl text-xs",
  lg: "size-12 rounded-2xl text-sm",
} as const;

interface SymbolBadgeProps {
  symbol: string;
  size?: keyof typeof SIZES;
  className?: string;
}

/** Company initials on a colour tied to the ticker. Decorative: the symbol is always written next to it. */
export function SymbolBadge({ symbol, size = "sm", className }: SymbolBadgeProps) {
  return (
    <span
      aria-hidden
      style={{ "--badge-h": hueFor(symbol) } as CSSProperties}
      className={cn(
        "inline-flex shrink-0 items-center justify-center font-semibold tracking-tight select-none",
        "bg-[oklch(0.93_0.05_var(--badge-h))] text-[oklch(0.38_0.13_var(--badge-h))] ring-1 ring-[oklch(0.85_0.07_var(--badge-h)/60%)]",
        "dark:bg-[oklch(0.32_0.08_var(--badge-h))] dark:text-[oklch(0.92_0.07_var(--badge-h))] dark:ring-[oklch(0.5_0.1_var(--badge-h)/40%)]",
        SIZES[size],
        className,
      )}
    >
      {symbolInitials(symbol)}
    </span>
  );
}
