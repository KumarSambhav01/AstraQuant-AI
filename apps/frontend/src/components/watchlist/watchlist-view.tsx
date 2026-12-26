"use client";

import { useState } from "react";
import { Star } from "lucide-react";

import { QueryError } from "@/components/common/query-error";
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
    <div className="mx-auto w-full max-w-4xl space-y-6 p-4 md:p-6">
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
            <div className="flex flex-col items-center px-4 py-10 text-center">
              <div className="flex size-12 items-center justify-center rounded-xl bg-primary/10">
                <Star className="size-5 text-primary" />
              </div>
              <p className="mt-4 font-medium">Your watchlist is empty</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Add a symbol above to start tracking its price.
              </p>
            </div>
          ) : (
            <ul className="divide-y border-t">
              {symbols.map((symbol) => (
                <WatchlistRow key={symbol} symbol={symbol} onRemove={setPendingRemoval} />
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <RemoveSymbolDialog symbol={pendingRemoval} onClose={() => setPendingRemoval(null)} />
    </div>
  );
}
