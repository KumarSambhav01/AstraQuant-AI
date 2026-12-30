"use client";

import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";

import { useMoney } from "@/hooks/use-money";
import { formatSignedPercent } from "@/lib/format";
import { cn } from "@/lib/utils";

interface PriceChangeProps {
  change: number;
  changePercent: number;
  /** Currency of `change` (the stock's own). */
  currency?: string;
  className?: string;
}

/** Day change in green (up), red (down) or muted (flat), in the display currency. */
export function PriceChange({ change, changePercent, currency = "USD", className }: PriceChangeProps) {
  const money = useMoney();
  const Icon = change > 0 ? ArrowUpRight : change < 0 ? ArrowDownRight : Minus;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 font-medium tabular-nums",
        change > 0 && "text-gain",
        change < 0 && "text-loss",
        change === 0 && "text-muted-foreground",
        className,
      )}
    >
      <Icon className="size-3.5 shrink-0" aria-hidden />
      {money.format(change, currency, { signed: true, precise: Math.abs(change) < 0.01 })} ({formatSignedPercent(changePercent)})
    </span>
  );
}
