"use client";

import { useMemo } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { LevelGauge } from "@/components/charts/level-gauge";
import { InfoTip } from "@/components/common/info-tip";
import { QueryError } from "@/components/common/query-error";
import { SymbolBadge } from "@/components/common/symbol-badge";
import { buildAllocation } from "@/components/portfolio/allocation";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ROUTES } from "@/constants/routes";
import { usePortfolioRisk, usePortfolioSummary } from "@/hooks/use-portfolio";
import { formatPercent, formatSignedPercent } from "@/lib/format";
import { GLOSSARY, GLOSSARY_HI } from "@/lib/glossary";
import { cn } from "@/lib/utils";
import type { Holding } from "@/types/portfolio";

/** recharts is loaded only when the allocation donut is shown. */
const AllocationChart = dynamic(
  () => import("@/components/portfolio/allocation-chart").then((m) => m.AllocationChart),
  { ssr: false, loading: () => <Skeleton className="mx-auto size-52 rounded-full" /> },
);

function AllocationCard({ holdings, currentValue }: { holdings: Holding[]; currentValue: string }) {
  const { slices } = useMemo(() => buildAllocation(holdings), [holdings]);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-1.5">
          Allocation
          <InfoTip label="Allocation" hi={GLOSSARY_HI.allocation}>{GLOSSARY.allocation}</InfoTip>
        </CardTitle>
        <CardDescription>How your money is split.</CardDescription>
      </CardHeader>
      <CardContent>
        <AllocationChart slices={slices} currentValue={currentValue} />
      </CardContent>
    </Card>
  );
}

const LEVEL_TEXT = {
  low: { word: "Spread out", className: "text-primary" },
  medium: { word: "Fairly concentrated", className: "text-highlight-text" },
  high: { word: "Concentrated", className: "text-destructive" },
} as const;

/** The HHI from the Risk tab as a gauge, with its two plain-words figures. */
function ConcentrationCard() {
  const risk = usePortfolioRisk(true);
  const concentration = risk.data?.concentration;
  const beta = risk.data?.beta;
  const largest = risk.data?.largestHolding;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-1.5">
          Concentration risk
          <InfoTip label="HHI" hi={GLOSSARY_HI.hhi}>{GLOSSARY.hhi}</InfoTip>
        </CardTitle>
        <CardDescription>Is too much in one stock?</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col justify-evenly gap-5">
        {risk.isPending ? (
          <Skeleton className="mx-auto h-32 w-60 rounded-t-full" />
        ) : risk.isError ? (
          <QueryError error={risk.error} onRetry={() => risk.refetch()} retrying={risk.isFetching} />
        ) : !concentration ? (
          <p className="py-10 text-center text-sm text-muted-foreground">Needs live prices, and none are available right now.</p>
        ) : (
          <>
            <LevelGauge
              value={concentration.hhi}
              max={10_000}
              level={concentration.level}
              label={`Concentration ${concentration.hhi.toLocaleString("en-US")} of 10,000: ${LEVEL_TEXT[concentration.level].word}`}
              className="max-w-68"
            >
              <span className="text-2xl leading-none font-semibold tracking-tight">
                {concentration.hhi.toLocaleString("en-US")}
              </span>
              <span className="mt-1 text-[11px] text-muted-foreground">of 10,000</span>
              <span className={cn("mt-1 text-xs font-semibold", LEVEL_TEXT[concentration.level].className)}>
                {LEVEL_TEXT[concentration.level].word}
              </span>
            </LevelGauge>
            <p className="text-center text-sm text-muted-foreground">
              Like owning about <strong className="text-foreground">{concentration.effectiveHoldings}</strong> equal-sized
              stocks. A lower score means more spread out.
            </p>

            <dl className="grid grid-cols-2 gap-2">
              <div className="rounded-xl bg-muted/60 p-3">
                <dt className="text-xs text-muted-foreground">Largest{largest ? ` · ${largest.symbol}` : ""}</dt>
                <dd className="mt-0.5 text-base font-semibold">{largest ? formatPercent(largest.percent) : "—"}</dd>
              </div>
              <div className="rounded-xl bg-muted/60 p-3">
                <dt className="flex items-center gap-1 text-xs text-muted-foreground">
                  Beta <InfoTip label="Beta" hi={GLOSSARY_HI.beta}>{GLOSSARY.beta}</InfoTip>
                </dt>
                <dd className="mt-0.5 text-base font-semibold">{beta ? beta.value : "—"}</dd>
              </div>
            </dl>
          </>
        )}
      </CardContent>
    </Card>
  );
}

const MAX_BARS = 6;

/** Unrealised P/L % per holding: gains to the right of the line, losses to the left. */
export function HoldingReturns({
  holdings,
  limit = MAX_BARS,
  showLink = true,
}: {
  holdings: Holding[];
  limit?: number;
  showLink?: boolean;
}) {
  const rows = holdings
    .filter((h): h is Holding & { unrealizedPnlPercent: string } => h.unrealizedPnlPercent !== null)
    .map((h) => ({ symbol: h.symbol, value: Number(h.unrealizedPnlPercent) }))
    .sort((a, b) => b.value - a.value);

  if (rows.length === 0) return null;

  // Too many: the best and the worst, still in order.
  const shown = rows.length <= limit ? rows : [...rows.slice(0, limit / 2), ...rows.slice(-limit / 2)];
  const up = Math.max(0, ...shown.map((r) => r.value));
  const down = Math.max(0, ...shown.map((r) => -r.value));
  const span = up + down || 1;
  const zero = (down / span) * 100;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Winners and losers</CardTitle>
        <CardDescription>
          Change since you bought, not counting stocks you sold.
          {rows.length > limit && ` Best and worst ${limit / 2} of ${rows.length}.`}
        </CardDescription>
        {showLink && (
          <CardAction>
            <Link href={ROUTES.portfolio} className={buttonVariants({ variant: "ghost", size: "sm" })}>
              Portfolio
              <ArrowRight />
            </Link>
          </CardAction>
        )}
      </CardHeader>
      <CardContent>
        <ul className="space-y-1">
          {shown.map(({ symbol, value }) => {
            const width = (Math.abs(value) / span) * 100;

            return (
              <li key={symbol}>
                <Link
                  href={ROUTES.stock(symbol)}
                  className="grid min-h-11 grid-cols-[minmax(0,7.5rem)_minmax(0,1fr)_4.5rem] items-center gap-3 rounded-lg px-1 transition-colors hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none sm:grid-cols-[minmax(0,10rem)_minmax(0,1fr)_5rem]"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <SymbolBadge symbol={symbol} className="max-sm:hidden" />
                    <span className="truncate font-medium" title={symbol}>{symbol}</span>
                  </span>
                  <span aria-hidden className="relative h-3">
                    <span className="absolute -inset-y-2.5 w-px bg-border" style={{ left: `${zero}%` }} />
                    <span
                      className={cn("absolute inset-y-0", value >= 0 ? "rounded-r bg-gain" : "rounded-l bg-loss")}
                      style={{
                        left: `${value >= 0 ? zero : zero - width}%`,
                        width: `max(2px, ${width}%)`,
                      }}
                    />
                  </span>
                  <span className={cn("text-right font-semibold", value > 0 && "text-gain", value < 0 && "text-loss")}>
                    {formatSignedPercent(value)}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}

/** Portfolio pictures for the dashboard; nothing until there is a holding. */
export function PortfolioInsights() {
  const portfolio = usePortfolioSummary();

  if (portfolio.isPending) {
    return (
      <div className="grid gap-4 md:grid-cols-2" aria-busy>
        <Skeleton className="h-80 rounded-2xl" />
        <Skeleton className="h-80 rounded-2xl" />
      </div>
    );
  }

  // The value card above already explains an error or an empty portfolio.
  if (portfolio.isError || portfolio.data.holdings.length === 0) return null;

  const { holdings, totals } = portfolio.data;

  return (
    <>
      <div className="grid gap-4 md:grid-cols-2">
        <AllocationCard holdings={holdings} currentValue={totals.currentValue} />
        <ConcentrationCard />
      </div>
      <HoldingReturns holdings={holdings} />
    </>
  );
}
