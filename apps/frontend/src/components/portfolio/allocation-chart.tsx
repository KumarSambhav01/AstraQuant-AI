"use client";

import { PieChart as PieChartIcon } from "lucide-react";
import { Pie, PieChart, Tooltip, type TooltipContentProps } from "recharts";
import type { NameType, ValueType } from "recharts/types/component/DefaultTooltipContent";

import type { AllocationSlice } from "@/components/portfolio/allocation";
import { useMoney } from "@/hooks/use-money";
import { formatPercent } from "@/lib/format";

interface AllocationChartProps {
  slices: AllocationSlice[];
  /** Backend currentValue (USD, every holding converted first), shown in the hole. */
  currentValue: string;
}

const SIZE = 208;

function SliceTooltip({ active, payload }: TooltipContentProps<ValueType, NameType>) {
  const slice = payload?.[0]?.payload as AllocationSlice | undefined;

  if (!active || !slice) return null;

  return (
    <div className="flex items-center gap-2 rounded-lg bg-popover px-2.5 py-1.5 text-xs text-popover-foreground shadow-md ring-1 ring-foreground/10">
      <span className="size-2.5 rounded-sm" style={{ background: slice.color }} aria-hidden />
      <span className="font-medium">{slice.label}</span>
      <span className="tabular-nums text-muted-foreground">{formatPercent(slice.percent)}</span>
    </div>
  );
}

/** Donut of allocationPercent with an HTML legend (the holdings table is the full table view). */
export function AllocationChart({ slices, currentValue }: AllocationChartProps) {
  const money = useMoney();

  if (slices.length === 0) {
    return (
      <div className="flex flex-col items-center py-10 text-center">
        <PieChartIcon className="size-6 text-muted-foreground" aria-hidden />
        <p className="mt-3 text-sm text-muted-foreground">
          No priced holdings to chart right now.
        </p>
      </div>
    );
  }

  const data = slices.map((slice) => ({ ...slice, fill: slice.color }));

  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-center lg:flex-col xl:flex-row">
      <div
        className="chart-reveal relative shrink-0"
        style={{ width: SIZE, height: SIZE }}
        role="img"
        aria-label={`Allocation: ${slices
          .map((slice) => `${slice.label} ${formatPercent(slice.percent)}`)
          .join(", ")}`}
      >
        <PieChart width={SIZE} height={SIZE}>
          <Pie
            data={data}
            dataKey="value"
            nameKey="label"
            innerRadius={SIZE / 2 - 34}
            outerRadius={SIZE / 2 - 4}
            startAngle={90}
            endAngle={-270}
            stroke="var(--card)"
            strokeWidth={2}
            cornerRadius={4}
            isAnimationActive={false}
          />
          <Tooltip content={SliceTooltip} cursor={false} />
        </PieChart>

        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-xs text-muted-foreground">Value</span>
          <span className="text-base font-semibold tabular-nums">{money.format(currentValue)}</span>
        </div>
      </div>

      <ul className="w-full min-w-0 space-y-2 text-sm">
        {slices.map((slice) => (
          <li key={slice.key} className="flex items-center gap-2">
            <span className="size-2.5 shrink-0 rounded-sm" style={{ background: slice.color }} aria-hidden />
            <span className="min-w-0 flex-1 truncate font-medium">{slice.label}</span>
            <span className="tabular-nums text-muted-foreground">{formatPercent(slice.percent)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
