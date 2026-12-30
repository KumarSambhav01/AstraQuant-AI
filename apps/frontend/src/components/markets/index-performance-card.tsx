"use client";

import { useState } from "react";
import dynamic from "next/dynamic";

import { INDEX_LINES } from "@/components/charts/index-lines";
import { InfoTip } from "@/components/common/info-tip";
import { QueryError } from "@/components/common/query-error";
import { RangePicker } from "@/components/common/range-picker";
import { StaleNotice } from "@/components/markets/stale-notice";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useMarketOverview } from "@/hooks/use-markets";
import { usePriceHistory } from "@/hooks/use-stocks";
import { formatIndexLevel, formatSignedPercent } from "@/lib/format";
import { GLOSSARY, GLOSSARY_HI } from "@/lib/glossary";
import { cn } from "@/lib/utils";
import type { PriceHistoryRange } from "@/types/market";

const Chart = dynamic(
  () => import("@/components/charts/index-performance").then((m) => m.IndexPerformanceChart),
  { ssr: false, loading: () => <Skeleton className="h-56 w-full sm:h-64" /> },
);

/** NIFTY 50 against SENSEX, from the price history the app already serves. */
export function IndexPerformanceCard() {
  const [range, setRange] = useState<PriceHistoryRange>("6M");
  const overview = useMarketOverview();
  const nifty = usePriceHistory(INDEX_LINES[0].symbol, range);
  const sensex = usePriceHistory(INDEX_LINES[1].symbol, range);
  const failed = nifty.isError && sensex.isError;
  const pending = nifty.isPending || sensex.isPending;

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <CardTitle className="flex items-center gap-1.5">
            Index performance
            <InfoTip label="NIFTY 50 and SENSEX" hi={GLOSSARY_HI.indices}>{GLOSSARY.indices}</InfoTip>
          </CardTitle>
          <CardDescription>Change since the start of the period.</CardDescription>
        </div>
        <RangePicker value={range} onChange={setRange} />
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Legend with today's level. */}
        <ul className="flex flex-wrap gap-x-8 gap-y-3">
          {INDEX_LINES.map((line) => {
            const quote = overview.data?.indices?.find((item) => item.symbol === line.symbol);
            const change = quote?.changePercent ?? null;

            return (
              <li key={line.symbol}>
                <p className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span aria-hidden className="h-0.5 w-4 rounded-full" style={{ background: line.color }} />
                  {line.name}
                </p>
                {quote && quote.price !== null && (
                  <p className="mt-0.5 flex items-baseline gap-2">
                    <span className="text-lg font-semibold tracking-tight">
                      {formatIndexLevel(quote.price, quote.currency)}
                    </span>
                    {change !== null && (
                      <span className={cn("text-xs font-medium", change > 0 && "text-gain", change < 0 && "text-loss")}>
                        {formatSignedPercent(change)} day
                      </span>
                    )}
                  </p>
                )}
              </li>
            );
          })}
        </ul>

        {pending ? (
          <Skeleton className="h-56 w-full sm:h-64" />
        ) : failed ? (
          <QueryError
            error={nifty.error}
            onRetry={() => {
              void nifty.refetch();
              void sensex.refetch();
            }}
            retrying={nifty.isFetching || sensex.isFetching}
          />
        ) : (
          <Chart
            nifty={nifty.data}
            sensex={sensex.data}
            range={range}
            faded={nifty.isPlaceholderData || sensex.isPlaceholderData}
          />
        )}

        {(nifty.data?.stale || sensex.data?.stale) && <StaleNotice>Showing the last saved history.</StaleNotice>}
        <p className="text-[11px] text-muted-foreground">Data: Yahoo Finance. Not investment advice.</p>
      </CardContent>
    </Card>
  );
}
