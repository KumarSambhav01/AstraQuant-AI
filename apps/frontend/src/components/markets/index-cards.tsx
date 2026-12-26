import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { formatDateTime, formatIndexLevel, formatSignedPercent } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { InstrumentQuote } from "@/types/markets";

/** NIFTY 50 and SENSEX: index levels in points (not money, so never converted). */
export function IndexCards({ indices }: { indices: InstrumentQuote[] }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {indices.map((index) => {
        const change = index.change;
        const Icon = change === null ? Minus : change > 0 ? ArrowUpRight : change < 0 ? ArrowDownRight : Minus;

        return (
          <Card key={index.symbol}>
            <CardContent className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold">{index.name}</span>
                <Badge variant="secondary">Index · India</Badge>
              </div>
              <p className="text-2xl font-semibold tracking-tight tabular-nums">
                {formatIndexLevel(index.price, index.currency)}
                {index.price !== null && <span className="ml-1 text-sm font-normal text-muted-foreground">pts</span>}
              </p>
              {change === null || index.changePercent === null ? (
                <p className="text-sm text-muted-foreground">—</p>
              ) : (
                <p
                  className={cn(
                    "inline-flex items-center gap-1 text-sm font-medium tabular-nums",
                    change > 0 && "text-emerald-600 dark:text-emerald-400",
                    change < 0 && "text-red-600 dark:text-red-400",
                    change === 0 && "text-muted-foreground",
                  )}
                >
                  <Icon className="size-3.5 shrink-0" aria-hidden />
                  {change > 0 ? "+" : change < 0 ? "-" : ""}
                  {formatIndexLevel(Math.abs(change), index.currency)} ({formatSignedPercent(index.changePercent)})
                </p>
              )}
              <p className="text-[11px] text-muted-foreground">
                {index.asOf ? `As of ${formatDateTime(index.asOf)}` : "Level unavailable"}
                {index.stale && " · last known"}
              </p>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
