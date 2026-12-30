"use client";

import { InfoTip } from "@/components/common/info-tip";
import { QueryError } from "@/components/common/query-error";
import { GLOSSARY, GLOSSARY_HI } from "@/lib/glossary";
import { SectionBoundary } from "@/components/common/section-boundary";
import { EarningsCalendarCard } from "@/components/markets/earnings-calendar";
import { EtfCards } from "@/components/markets/etf-cards";
import { IndexCards } from "@/components/markets/index-cards";
import { IndexPerformanceCard } from "@/components/markets/index-performance-card";
import { MarketStatusCard } from "@/components/markets/market-status-card";
import { MoversCard } from "@/components/markets/movers-card";
import { StaleNotice } from "@/components/markets/stale-notice";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useMarketOverview } from "@/hooks/use-markets";
import { ExplainPageButton } from "@/components/voice/explain-page-button";

function OverviewSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-16 rounded-xl" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-44 rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-72 rounded-xl" />
    </div>
  );
}

export function MarketsView() {
  const overview = useMarketOverview();

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-6 p-3 sm:p-4 lg:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Markets</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            US market snapshot from Finnhub plus NIFTY 50 and SENSEX. Prices shown in your display currency; quotes
            refresh every minute.
          </p>
        </div>
        <ExplainPageButton page="markets" />
      </div>

      {overview.isPending ? (
        <OverviewSkeleton />
      ) : overview.isError ? (
        <Card>
          <CardContent>
            <QueryError error={overview.error} onRetry={() => overview.refetch()} retrying={overview.isFetching} />
          </CardContent>
        </Card>
      ) : (
        <div className="stagger space-y-6">
          <SectionBoundary label="Market status">
            <MarketStatusCard status={overview.data.status} />
          </SectionBoundary>

          <section aria-labelledby="etf-heading" className="space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="etf-heading" className="flex items-center gap-1.5 text-lg font-semibold">
                Index ETFs
                <InfoTip label="ETF" hi={GLOSSARY_HI.etf}>{GLOSSARY.etf}</InfoTip>
              </h2>
              <p className="text-xs text-muted-foreground">
                Exchange-traded funds that track an index, not the index values.
              </p>
            </div>
            <SectionBoundary label="Index ETFs">
              <EtfCards etfs={overview.data.etfs} />
            </SectionBoundary>
          </section>

          {(overview.data.indices?.length ?? 0) > 0 && (
            <section aria-labelledby="india-heading" className="space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 id="india-heading" className="flex items-center gap-2 text-lg font-semibold">
                  Indian indices
                  <InfoTip label="NIFTY 50 and SENSEX" hi={GLOSSARY_HI.indices}>
                    {GLOSSARY.indices}
                  </InfoTip>
                </h2>
                <p className="text-xs text-muted-foreground">NSE and BSE benchmark levels, in points.</p>
              </div>
              <SectionBoundary label="Indian indices">
                <IndexCards indices={overview.data.indices} />
              </SectionBoundary>
            </section>
          )}

          <SectionBoundary label="Index performance">
            <IndexPerformanceCard />
          </SectionBoundary>

          <SectionBoundary label="Top movers">
            <MoversCard movers={overview.data.movers} marketOpen={overview.data.status?.isOpen ?? null} />
          </SectionBoundary>

          {overview.data.stale && (
            <StaleNotice>Some quotes are the last known values: the market data provider is busy.</StaleNotice>
          )}
        </div>
      )}

      <SectionBoundary label="Earnings calendar">
        <EarningsCalendarCard />
      </SectionBoundary>
    </div>
  );
}
