import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";

import { formatSignedMoney, formatSignedPercent } from "@/lib/format";
import { cn } from "@/lib/utils";

interface PriceChangeProps {
  change: number;
  changePercent: number;
  className?: string;
}

/** Day change in green (up), red (down) or muted (flat). */
export function PriceChange({ change, changePercent, className }: PriceChangeProps) {
  const Icon = change > 0 ? ArrowUpRight : change < 0 ? ArrowDownRight : Minus;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 font-medium tabular-nums",
        change > 0 && "text-emerald-600 dark:text-emerald-400",
        change < 0 && "text-red-600 dark:text-red-400",
        change === 0 && "text-muted-foreground",
        className,
      )}
    >
      <Icon className="size-3.5 shrink-0" aria-hidden />
      {formatSignedMoney(change)} ({formatSignedPercent(changePercent)})
    </span>
  );
}
