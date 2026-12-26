"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, BriefcaseBusiness } from "lucide-react";

import { QueryError } from "@/components/common/query-error";
import { AddTransactionDialog } from "@/components/portfolio/add-transaction-dialog";
import { AllocationChart } from "@/components/portfolio/allocation-chart";
import { buildAllocation } from "@/components/portfolio/allocation";
import { HoldingsTable } from "@/components/portfolio/holdings-table";
import {
  PortfolioSummaryCards,
  PortfolioSummaryCardsSkeleton,
} from "@/components/portfolio/portfolio-summary-cards";
import { RiskPanel } from "@/components/portfolio/risk-panel";
import { TransactionsCard } from "@/components/portfolio/transactions-card";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { usePortfolioSummary } from "@/hooks/use-portfolio";
import type { PortfolioSummary } from "@/types/portfolio";

function UnpricedNotice({ symbols }: { symbols: string[] }) {
  return (
    <div
      role="status"
      className="flex gap-2.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2.5 text-sm text-amber-800 dark:text-amber-300"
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

function HoldingsSection({ summary }: { summary: PortfolioSummary }) {
  const { slices, colorBySymbol } = useMemo(
    () => buildAllocation(summary.holdings),
    [summary.holdings],
  );

  if (summary.holdings.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center py-10 text-center">
          <div className="flex size-12 items-center justify-center rounded-xl bg-primary/10">
            <BriefcaseBusiness className="size-5 text-primary" />
          </div>
          <p className="mt-4 font-medium">No open positions</p>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">
            Add a buy transaction to see your holdings, P/L and allocation here.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <section className="grid gap-4 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle>
            Holdings
            <span className="ml-2 text-sm font-normal text-muted-foreground">
              {summary.holdingsCount}
            </span>
          </CardTitle>
          <CardDescription>
            Valued at {new Date(summary.asOf).toLocaleTimeString("en-US", { timeStyle: "short" })} prices (USD).
          </CardDescription>
        </CardHeader>
        <CardContent className="px-0">
          <HoldingsTable holdings={summary.holdings} colorBySymbol={colorBySymbol} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Allocation</CardTitle>
          <CardDescription>Share of the priced portfolio value.</CardDescription>
        </CardHeader>
        <CardContent>
          <AllocationChart slices={slices} currentValue={summary.totals.currentValue} />
        </CardContent>
      </Card>
    </section>
  );
}

type PortfolioTab = "overview" | "risk";

export function PortfolioView() {
  const summary = usePortfolioSummary();
  const [tab, setTab] = useState<PortfolioTab>("overview");

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-6 p-4 md:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Portfolio</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Holdings, profit and loss, and every trade you&apos;ve recorded (USD).
          </p>
        </div>
        <AddTransactionDialog />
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

        <TabsContent value="overview" className="space-y-6">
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
              <PortfolioSummaryCards totals={summary.data.totals} />
              <HoldingsSection summary={summary.data} />
            </>
          )}

          <TransactionsCard />
        </TabsContent>

        <TabsContent value="risk">
          <RiskPanel active={tab === "risk"} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
