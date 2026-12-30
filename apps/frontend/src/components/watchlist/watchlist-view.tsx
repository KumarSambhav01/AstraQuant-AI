"use client";

import { useState } from "react";
import { Star } from "lucide-react";

import { EmptyState } from "@/components/common/empty-state";
import { QueryError } from "@/components/common/query-error";
import { SectionBoundary } from "@/components/common/section-boundary";
import { TopMoversCard } from "@/components/markets/movers-card";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { AddSymbolForm } from "@/components/watchlist/add-symbol-form";
import { RemoveSymbolDialog } from "@/components/watchlist/remove-symbol-dialog";
import { WatchlistRow } from "@/components/watchlist/watchlist-row";
import { useWatchlist } from "@/hooks/use-stocks";

export function WatchlistView() {
  const watchlist = useWatchlist();
  const [pendingRemoval, setPendingRemoval] = useState<string | null>(null);

  const symbols = watchlist.data?.map((item) => item.symbol) ?? [];

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-4 p-3 sm:p-4 lg:p-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Watchlist</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Track the companies you follow (US, NSE and BSE) with live quotes in your display currency.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Add a symbol</CardTitle>
          <CardDescription>Enter a ticker such as AAPL, MSFT or BRK.B.</CardDescription>
        </CardHeader>
        <CardContent>
          <AddSymbolForm existingSymbols={symbols} />
        </CardContent>
      </Card>

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_22rem] 2xl:grid-cols-[minmax(0,1fr)_26rem]">
      <Card>
        <CardHeader>
          <CardTitle>
            Tracked symbols
            {watchlist.isSuccess && (
              <span className="ml-2 text-sm font-normal text-muted-foreground">
                {symbols.length}
              </span>
            )}
          </CardTitle>
        </CardHeader>

        <CardContent className="px-0">
          {watchlist.isPending ? (
            <ul className="divide-y" aria-busy>
              {Array.from({ length: 4 }, (_, index) => (
                <li key={index} className="flex items-center justify-between px-4 py-3">
                  <Skeleton className="h-4 w-14" />
                  <Skeleton className="h-4 w-32" />
                </li>
              ))}
            </ul>
          ) : watchlist.isError ? (
            <div className="px-4">
              <QueryError
                error={watchlist.error}
                onRetry={() => watchlist.refetch()}
                retrying={watchlist.isFetching}
              />
            </div>
          ) : symbols.length === 0 ? (
            <EmptyState
              icon={Star}
              title="Your watchlist is empty"
              description="Add a symbol above, or search for a company, to start tracking its price."
            />
          ) : (
            <ul className="divide-y border-t">
              {symbols.map((symbol) => (
                <WatchlistRow key={symbol} symbol={symbol} onRemove={setPendingRemoval} />
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

        <SectionBoundary label="Top movers">
          <TopMoversCard />
        </SectionBoundary>
      </div>

      <RemoveSymbolDialog symbol={pendingRemoval} onClose={() => setPendingRemoval(null)} />
    </div>
  );
}
