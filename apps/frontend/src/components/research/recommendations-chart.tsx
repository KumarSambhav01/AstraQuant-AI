"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipContentProps } from "recharts";
import type { NameType, ValueType } from "recharts/types/component/DefaultTooltipContent";

import type { RecommendationTrend } from "@/types/research";

/** Diverging buy (blue) ↔ sell (red) with a gray hold midpoint; hex fallbacks if the stylesheet is stale. */
const SERIES = [
  { key: "strongBuy", label: "Strong buy", color: "var(--rating-strong-buy, #1a56a8)" },
  { key: "buy", label: "Buy", color: "var(--rating-buy, #4a8fe8)" },
  { key: "hold", label: "Hold", color: "var(--rating-hold, #bcbcbc)" },
  { key: "sell", label: "Sell", color: "var(--rating-sell, #f0806a)" },
  { key: "strongSell", label: "Strong sell", color: "var(--rating-strong-sell, #b02a20)" },
] as const;

const monthLabel = (period: string) => {
  const [year, month] = period.split("-").map(Number);

  return new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString("en-US", {
    month: "short",
    year: "2-digit",
    timeZone: "UTC",
  });
};

function RatingsTooltip({ active, payload }: TooltipContentProps<ValueType, NameType>) {
  const row = payload?.[0]?.payload as (RecommendationTrend & { label: string }) | undefined;

  if (!active || !row) return null;

  return (
    <div className="rounded-lg bg-popover px-3 py-2 text-xs text-popover-foreground shadow-md ring-1 ring-foreground/10">
      <p className="mb-1 font-medium">{row.label}</p>
      <ul className="space-y-0.5">
        {SERIES.map((s) => (
          <li key={s.key} className="flex items-center gap-2">
            <span className="size-2.5 rounded-sm" style={{ background: s.color }} aria-hidden />
            <span className="flex-1">{s.label}</span>
            <span className="tabular-nums">{row[s.key]}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Monthly analyst counts as stacked bars (oldest → newest), with a legend and a table view. */
export function RecommendationsChart({ trends }: { trends: RecommendationTrend[] }) {
  const data = [...trends].reverse().map((row) => ({ ...row, label: monthLabel(row.period) }));
  const latest = trends[0];

  return (
    <div className="space-y-4">
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground" aria-label="Legend">
        {SERIES.map((s) => (
          <li key={s.key} className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm" style={{ background: s.color }} aria-hidden />
            {s.label}
          </li>
        ))}
      </ul>

      <div className="chart-reveal relative h-56 w-full" aria-hidden>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: -20 }} barCategoryGap="25%">
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={12} stroke="var(--muted-foreground)" />
            <YAxis allowDecimals={false} tickLine={false} axisLine={false} fontSize={12} stroke="var(--muted-foreground)" />
            <Tooltip content={RatingsTooltip} cursor={{ fill: "var(--muted)", opacity: 0.5 }} />
            {SERIES.map((s, index) => (
              <Bar
                key={s.key}
                dataKey={s.key}
                stackId="ratings"
                fill={s.color}
                stroke="var(--card)"
                strokeWidth={1}
                radius={index === SERIES.length - 1 ? [4, 4, 0, 0] : 0}
                isAnimationActive={false}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>

      <details className="text-sm">
        <summary className="cursor-pointer text-xs text-muted-foreground select-none">Show as table</summary>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full text-right text-xs tabular-nums">
            <caption className="sr-only">Analyst recommendations by month</caption>
            <thead className="text-muted-foreground">
              <tr>
                <th scope="col" className="py-1 text-left font-medium">Month</th>
                {SERIES.map((s) => (
                  <th key={s.key} scope="col" className="py-1 pl-3 font-medium">{s.label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {trends.map((row) => (
                <tr key={row.period} className="border-t">
                  <th scope="row" className="py-1 text-left font-normal">{monthLabel(row.period)}</th>
                  {SERIES.map((s) => (
                    <td key={s.key} className="py-1 pl-3">{row[s.key]}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>

      {latest && (
        <p className="sr-only">
          Latest month {monthLabel(latest.period)}:{" "}
          {SERIES.map((s) => `${s.label} ${latest[s.key]}`).join(", ")}.
        </p>
      )}
    </div>
  );
}
