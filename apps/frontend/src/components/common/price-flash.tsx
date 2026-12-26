"use client";

import { useState, type ReactNode } from "react";

import { cn } from "@/lib/utils";

interface PriceFlashProps {
  /** The number being watched; a change from the last render flashes. */
  value: number | null | undefined;
  children: ReactNode;
  className?: string;
}

/**
 * A 250 ms green (up) or red (down) background wash when a live price changes.
 * Never on first render; background only, so layout never moves.
 */
export function PriceFlash({ value, children, className }: PriceFlashProps) {
  const [previous, setPrevious] = useState(value);
  const [flash, setFlash] = useState<{ direction: "up" | "down"; key: number } | null>(null);

  // Adjust state while rendering when the watched value changes (no effect needed).
  if (value !== previous) {
    if (typeof value === "number" && typeof previous === "number" && value !== previous) {
      setFlash({ direction: value > previous ? "up" : "down", key: (flash?.key ?? 0) + 1 });
    }
    setPrevious(value);
  }

  return (
    <span
      key={flash?.key ?? 0}
      className={cn(
        "-mx-1 rounded px-1",
        flash?.direction === "up" && "animate-flash-up",
        flash?.direction === "down" && "animate-flash-down",
        className,
      )}
    >
      {children}
    </span>
  );
}
