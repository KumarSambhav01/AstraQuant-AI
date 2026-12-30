"use client";

import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { AlertTriangle, BriefcaseBusiness, Info } from "lucide-react";

import { InfoTip } from "@/components/common/info-tip";
import { EmptyState } from "@/components/common/empty-state";
import { QueryError } from "@/components/common/query-error";
import { GLOSSARY, GLOSSARY_HI } from "@/lib/glossary";
import { SectionBoundary } from "@/components/common/section-boundary";
import { StaleNotice } from "@/components/markets/stale-notice";
import { HoldingReturns } from "@/components/dashboard/insight-cards";
import { AddTransactionDialog } from "@/components/portfolio/add-transaction-dialog";
import { buildAllocation } from "@/components/portfolio/allocation";
import { HoldingsTable } from "@/components/portfolio/holdings-table";
import {
  PortfolioSummaryCards,
  PortfolioSummaryCardsSkeleton,
} from "@/components/portfolio/portfolio-summary-cards";
import { RiskPanel } from "@/components/portfolio/risk-panel";
import { ExplainPageButton } from "@/components/voice/explain-page-button";
import { TransactionsCard } from "@/components/portfolio/transactions-card";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useMoney } from "@/hooks/use-money";
import { usePortfolioSummary } from "@/hooks/use-portfolio";
import { usePageTabStore } from "@/lib/voice/page-context";
import type { PortfolioSummary } from "@/types/portfolio";

/** recharts is loaded only when the allocation donut is shown. */
const AllocationChart = dynamic(
  () => import("@/components/portfolio/allocation-chart").then((m) => m.AllocationChart),
  { ssr: false, loading: () => <Skeleton className="mx-auto size-52 rounded-full" /> },
);

function UnpricedNotice({ symbols }: { symbols: string[] }) {
  return (
    <div
      role="status"
      className="flex gap-2.5 rounded-lg border border-highlight/30 bg-highlight/10 px-3 py-2.5 text-sm text-highlight-text"
    >
      <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
      <p>
        Live prices are unavailable for {symbols.length > 0 ? symbols.join(", ") : "some holdings"}.
        Current value, unrealised P/L and allocation leave {symbols.length === 1 ? "it" : "them"} out
        until a quote comes back; missing values show as “—”.
      </p>
    </div>
  );
}

/** Shown when the portfolio holds non-USD stocks: how totals were converted. */
function CurrencyNote({ summary }: { summary: PortfolioSummary }) {
  const money = useMoney();

  if (!summary.currencyNote) return null;

  const rates = summary.exchangeRates;

  return (
    <div
      role="note"
      className="flex gap-2.5 rounded-lg border bg-muted/40 px-3 py-2.5 text-sm text-muted-foreground"
    >
      <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
      <p>
        {summary.currencyNote}
        {rates && Object.keys(rates.rates).length > 0 && (
          <>
            {" "}
            Rates used:{" "}
            {Object.entries(rates.rates)
              .map(([code, rate]) => `1 USD = ${money.formatIn(rate, code, { precise: true })}`)
              .join(", ")}
            {rates.stale && " (saved copy)"}.
          </>
        )}
      </p>
    </div>
  );
}

function HoldingsSection({ summary }: { summary: PortfolioSummary }) {
  const money = useMoney();
  const { slices, colorBySymbol } = useMemo(
    () => buildAllocation(summary.holdings),
    [summary.holdings],
  );

  if (summary.holdings.length === 0) {
    return (
      <Card>
        <CardContent>
          <EmptyState
            icon={BriefcaseBusiness}
            title="No open positions"
            description="Use “Add transaction” to record a buy. Your holdings, P/L and allocation appear here."
          />
        </CardContent>
      </Card>
    );
  }

  return (
    // Holdings get the full width until there is room for the table and the donut side by side.
    <section className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle>
            Holdings
            <span className="ml-2 text-sm font-normal text-muted-foreground">
              {summary.holdingsCount}
            </span>
          </CardTitle>
          <CardDescription>
            Valued at {new Date(summary.asOf).toLocaleTimeString("en-US", { timeStyle: "short" })} prices, shown in{" "}
            {money.displayCurrency}.
          </CardDescription>
        </CardHeader>
        <CardContent className="px-0">
          <SectionBoundary label="Holdings">
            <HoldingsTable holdings={summary.holdings} colorBySymbol={colorBySymbol} />
          </SectionBoundary>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-1.5">
            Allocation
            <InfoTip label="Allocation" hi={GLOSSARY_HI.allocation}>{GLOSSARY.allocation}</InfoTip>
          </CardTitle>
          <CardDescription>Share of the priced portfolio value.</CardDescription>
        </CardHeader>
        <CardContent>
          <SectionBoundary label="Allocation chart">
            <AllocationChart slices={slices} currentValue={summary.totals.currentValue} />
          </SectionBoundary>
        </CardContent>
      </Card>

      <div className="min-w-0 2xl:col-span-3">
        <HoldingReturns holdings={summary.holdings} limit={12} showLink={false} />
      </div>
    </section>
  );
}

type PortfolioTab = "overview" | "risk";

export function PortfolioView() {
  const summary = usePortfolioSummary();
  const [tab, setTab] = useState<PortfolioTab>("overview");

  // The voice assistant explains the open tab.
  useEffect(() => {
    usePageTabStore.getState().setTab(tab);

    return () => usePageTabStore.getState().setTab(null);
  }, [tab]);

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-4 p-3 sm:p-4 lg:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Portfolio</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Holdings, profit and loss, and every trade you&apos;ve recorded, shown in your display currency.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {/* Explains the open tab: holdings on Overview, risk figures on Risk. */}
          <ExplainPageButton key={tab} page={tab === "risk" ? "risk" : "portfolio"} />
          <AddTransactionDialog />
        </div>
      </div>

      <Tabs value={tab} onValueChange={(value) => setTab(value as PortfolioTab)} className="gap-4">
        <TabsList>
          <TabsTrigger value="overview" className="px-3">
            Overview
          </TabsTrigger>
          <TabsTrigger value="risk" className="px-3">
            Risk
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          {summary.isPending ? (
            <>
              <PortfolioSummaryCardsSkeleton />
              <section className="grid gap-4 lg:grid-cols-3" aria-busy>
                <Skeleton className="h-72 rounded-xl lg:col-span-2" />
                <Skeleton className="h-72 rounded-xl" />
              </section>
            </>
          ) : summary.isError ? (
            <Card>
              <CardContent>
                <QueryError
                  error={summary.error}
                  onRetry={() => summary.refetch()}
                  retrying={summary.isFetching}
                />
              </CardContent>
            </Card>
          ) : (
            <>
              {!summary.data.pricesComplete && <UnpricedNotice symbols={summary.data.unpricedSymbols} />}
              {(summary.data.stalePriceSymbols?.length ?? 0) > 0 && (
                <StaleNotice>
                  {`Last saved prices for ${summary.data.stalePriceSymbols?.join(", ")}: the market data provider is unavailable.`}
                </StaleNotice>
              )}
              {(summary.data.unconvertedSymbols?.length ?? 0) > 0 && (
                <StaleNotice>
                  {`No exchange rate right now for ${summary.data.unconvertedSymbols.join(", ")}: left out of the totals and allocation until rates are back.`}
                </StaleNotice>
              )}
              <CurrencyNote summary={summary.data} />
              <SectionBoundary label="Portfolio summary">
                <PortfolioSummaryCards totals={summary.data.totals} />
              </SectionBoundary>
              <HoldingsSection summary={summary.data} />
            </>
          )}

          <SectionBoundary label="Transactions">
            <TransactionsCard />
          </SectionBoundary>
        </TabsContent>

        <TabsContent value="risk">
          <SectionBoundary label="Risk analysis">
            <RiskPanel active={tab === "risk"} />
          </SectionBoundary>
        </TabsContent>
      </Tabs>
    </div>
  );
}
