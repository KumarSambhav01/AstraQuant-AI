"use client";

import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";

import { useMoney } from "@/hooks/use-money";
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
  const money = useMoney();

  if (amount === null) {
    return <span className={cn("text-muted-foreground", className)}>—</span>;
  }

  const sign = Math.sign(Number(amount));
  const Icon = sign > 0 ? ArrowUpRight : sign < 0 ? ArrowDownRight : Minus;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 font-medium tabular-nums",
        sign > 0 && "text-emerald-600 dark:text-emerald-400",
        sign < 0 && "text-red-600 dark:text-red-400",
        sign === 0 && "text-muted-foreground",
        className,
      )}
    >
      <Icon className="size-3.5 shrink-0" aria-hidden />
      {money.format(amount, currency, { signed: true })}
      {percent != null && ` (${formatSignedPercent(percent)})`}
    </span>
  );
}
