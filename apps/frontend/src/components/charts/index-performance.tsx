"use client";

import { useMemo } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from "recharts";
import type { NameType, ValueType } from "recharts/types/component/DefaultTooltipContent";

import { INDEX_LINES } from "@/components/charts/index-lines";
import { formatSignedPercent } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { PriceHistory, PriceHistoryRange } from "@/types/market";

interface Row {
  day: string;
  time: number;
  a?: number;
  b?: number;
}

const istDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" });
const shortDay = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
const month = new Intl.DateTimeFormat("en-IN", { month: "short", year: "2-digit", timeZone: "Asia/Kolkata" });
const full = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });

/** Both indices as % change since the first close of the range, so they share one axis. */
function toRows(nifty: PriceHistory | undefined, sensex: PriceHistory | undefined): Row[] {
  const rows = new Map<string, Row>();

  for (const [key, history] of [["a", nifty], ["b", sensex]] as const) {
    const first = history?.points.find((p) => p.close > 0)?.close;

    if (!history || !first) continue;

    for (const { time, close } of history.points) {
      const day = istDay.format(new Date(time * 1000));
      const row = rows.get(day) ?? { day, time };

      row[key] = (close / first - 1) * 100;
      rows.set(day, row);
    }
  }

  return [...rows.values()].sort((x, y) => x.time - y.time);
}

function PerformanceTooltip({ active, payload }: TooltipContentProps<ValueType, NameType>) {
  const row = payload?.[0]?.payload as Row | undefined;

  if (!active || !row) return null;

  return (
    <div className="space-y-1 rounded-lg bg-popover px-3 py-2 text-xs text-popover-foreground shadow-md ring-1 ring-border">
      <p className="text-muted-foreground">{full.format(new Date(row.time * 1000))}</p>
      {INDEX_LINES.map((line, index) => {
        const value = index === 0 ? row.a : row.b;

        return value === undefined ? null : (
          <p key={line.symbol} className="flex items-center gap-2">
            <span aria-hidden className="h-0.5 w-3 rounded-full" style={{ background: line.color }} />
            <span>{line.name}</span>
            <span className="ml-auto pl-3 font-semibold tabular-nums">{formatSignedPercent(value)}</span>
          </p>
        );
      })}
    </div>
  );
}

/** Two-line comparison chart (lazy-loaded: it brings recharts). */
export function IndexPerformanceChart({
  nifty,
  sensex,
  range,
  faded,
}: {
  nifty?: PriceHistory;
  sensex?: PriceHistory;
  range: PriceHistoryRange;
  faded?: boolean;
}) {
  const rows = useMemo(() => toRows(nifty, sensex), [nifty, sensex]);

  if (rows.length < 2) {
    return <p className="py-20 text-center text-sm text-muted-foreground">No index history for this period.</p>;
  }

  const last = rows.at(-1);
  const summary = INDEX_LINES.map((line, i) => {
    const value = i === 0 ? last?.a : last?.b;

    return value === undefined ? null : `${line.name} ${formatSignedPercent(value)}`;
  }).filter(Boolean);
  const axis = range === "1Y" || range === "5Y" ? month : shortDay;

  return (
    <div
      role="img"
      aria-label={`Change over ${range}: ${summary.join(", ")}`}
      className={cn("chart-reveal relative h-56 w-full transition-opacity sm:h-64", faded && "opacity-60")}
    >
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis
            dataKey="time"
            tickFormatter={(time: number) => axis.format(new Date(time * 1000))}
            tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
            tickLine={false}
            axisLine={false}
            minTickGap={40}
          />
          <YAxis
            tickFormatter={(value: number) => `${value > 0 ? "+" : ""}${Number(value.toFixed(1))}%`}
            tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
            tickLine={false}
            axisLine={false}
            width={48}
          />
          <ReferenceLine y={0} stroke="var(--muted-foreground)" strokeOpacity={0.5} />
          <Tooltip content={PerformanceTooltip} cursor={{ stroke: "var(--muted-foreground)", strokeOpacity: 0.4 }} />
          {INDEX_LINES.map((line, index) => (
            <Line
              key={line.symbol}
              type="monotone"
              dataKey={index === 0 ? "a" : "b"}
              name={line.name}
              stroke={line.color}
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 4, stroke: "var(--card)", strokeWidth: 2 }}
              connectNulls
              isAnimationActive={false}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
