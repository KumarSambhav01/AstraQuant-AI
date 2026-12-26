"use client";

import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";

import { Money } from "@/components/common/amount";
import { formatSignedPercent } from "@/lib/format";
import { cn } from "@/lib/utils";

interface PnlValueProps {
  /** Decimal string from the API; null when it can't be valued (no price). */
  amount: string | null;
  /** Currency of `amount` (USD for portfolio totals). */
  currency?: string;
  percent?: string | null;
  className?: string;
}

/** Profit/loss in green (gain), red (loss) or muted (flat), with an arrow so it isn't colour-only. */
export function PnlValue({ amount, currency = "USD", percent, className }: PnlValueProps) {
  if (amount === null) {
    return <span className={cn("text-muted-foreground", className)}>—</span>;
  }

  const sign = Math.sign(Number(amount));
  const Icon = sign > 0 ? ArrowUpRight : sign < 0 ? ArrowDownRight : Minus;

  return (
    <span
      className={cn(
        // Arrow, sign, symbol and digits stay on one line; only the percentage may move below.
        "inline-flex max-w-full min-w-0 flex-wrap items-center gap-x-1 font-medium tabular-nums",
        sign > 0 && "text-gain",
        sign < 0 && "text-loss",
        sign === 0 && "text-muted-foreground",
        className,
      )}
    >
      <span className="inline-flex max-w-full min-w-0 flex-nowrap items-center gap-1">
        <Icon className="size-[0.85em] min-w-3 shrink-0" aria-hidden />
        <Money value={amount} from={currency} options={{ signed: true }} />
      </span>
      {percent != null && <span className="whitespace-nowrap text-[0.85em]">({formatSignedPercent(percent)})</span>}
    </span>
  );
}
