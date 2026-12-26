"use client";

import { useMemo, useState } from "react";
import { LineChart as LineChartIcon } from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from "recharts";
import type { NameType, ValueType } from "recharts/types/component/DefaultTooltipContent";

import { QueryError } from "@/components/common/query-error";
import { StaleNotice } from "@/components/markets/stale-notice";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useMoney } from "@/hooks/use-money";
import { usePriceHistory } from "@/hooks/use-stocks";
import { cn } from "@/lib/utils";
import { PRICE_HISTORY_RANGES, type PriceHistoryRange } from "@/types/market";

const LINE_COLOR = "var(--series-1, #257de0)";

const dayFormat = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" });
const monthFormat = new Intl.DateTimeFormat("en-IN", { month: "short", year: "2-digit" });
const fullFormat = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" });

/**
 * Our own closing-price chart for NSE/BSE stocks (TradingView's free widget
 * doesn't cover them), from the backend's Yahoo history.
 */
export function PriceHistoryChart({ symbol }: { symbol: string }) {
  const [range, setRange] = useState<PriceHistoryRange>("6M");
  const history = usePriceHistory(symbol, range);
  const money = useMoney();

  const data = history.data;
  const currency = data?.currency ?? "INR";
  const points = useMemo(() => data?.points ?? [], [data]);
  const first = points[0]?.close;
  const last = points.at(-1)?.close;
  const up = first !== undefined && last !== undefined ? last >= first : true;
  const longRange = range === "1Y" || range === "5Y";

  // A render function (recharts calls it), not a component, so it may close over `money`.
  const renderTooltip = ({ active, payload }: TooltipContentProps<ValueType, NameType>) => {
    const point = payload?.[0]?.payload as { time: number; close: number } | undefined;

    if (!active || !point) return null;

    return (
      <div className="rounded-lg bg-popover px-2.5 py-1.5 text-xs text-popover-foreground shadow-md ring-1 ring-foreground/10">
        <p className="text-muted-foreground">{fullFormat.format(new Date(point.time * 1000))}</p>
        <p className="font-medium tabular-nums">
          {money.format(point.close, currency, { precise: true, withOriginal: true })}
        </p>
      </div>
    );
  };

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
        <div>
          <CardTitle>Price history</CardTitle>
          <CardDescription>
            Closing prices ({range === "5Y" ? "weekly" : "daily"}) in {currency}
            {money.displayCurrency !== currency && `, shown in ${money.displayCurrency}`}.
          </CardDescription>
        </div>
        <div role="radiogroup" aria-label="Chart range" className="flex gap-1 rounded-lg bg-muted p-1">
          {PRICE_HISTORY_RANGES.map((option) => (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={range === option}
              onClick={() => setRange(option)}
              className={cn(
                "h-7 rounded-md px-2.5 text-xs font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                range === option
                  ? "bg-background text-foreground shadow-sm dark:bg-input/50"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {option}
            </button>
          ))}
        </div>
      </CardHeader>

      <CardContent className="space-y-3">
        {history.isPending ? (
          <Skeleton className="h-72 w-full" />
        ) : history.isError ? (
          <QueryError error={history.error} onRetry={() => history.refetch()} retrying={history.isFetching} />
        ) : points.length < 2 ? (
          <div className="flex h-72 flex-col items-center justify-center text-center">
            <LineChartIcon className="size-6 text-muted-foreground" aria-hidden />
            <p className="mt-3 text-sm text-muted-foreground">No price history for this period.</p>
          </div>
        ) : (
          <div
            className={cn("chart-reveal relative h-64 w-full transition-opacity sm:h-72", history.isPlaceholderData && "opacity-60")}
            role="img"
            aria-label={`${symbol} closing price over ${range}: from ${money.format(first, currency)} to ${money.format(last, currency)}`}
          >
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={points} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                <defs>
                  <linearGradient id="price-fill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={LINE_COLOR} stopOpacity={0.25} />
                    <stop offset="100%" stopColor={LINE_COLOR} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="var(--border)" />
                <XAxis
                  dataKey="time"
                  tickFormatter={(time: number) =>
                    (longRange ? monthFormat : dayFormat).format(new Date(time * 1000))
                  }
                  tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                  tickLine={false}
                  axisLine={false}
                  minTickGap={40}
                />
                <YAxis
                  domain={["auto", "auto"]}
                  tickFormatter={(value: number) => money.format(value, currency, { compact: true })}
                  tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                  tickLine={false}
                  axisLine={false}
                  width={72}
                />
                <Tooltip content={renderTooltip} />
                <Area
                  type="monotone"
                  dataKey="close"
                  stroke={up ? LINE_COLOR : "var(--destructive, #dc2626)"}
                  strokeWidth={2}
                  fill="url(#price-fill)"
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}

        {data?.stale && <StaleNotice>Showing the last saved history: the market data provider is unavailable.</StaleNotice>}
        <p className="text-[11px] text-muted-foreground">Data: Yahoo Finance. Not investment advice.</p>
      </CardContent>
    </Card>
  );
}
