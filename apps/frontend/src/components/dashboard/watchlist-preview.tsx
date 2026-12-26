"use client";

import Link from "next/link";
import { ArrowRight, Star } from "lucide-react";

import { EmptyState } from "@/components/common/empty-state";
import { QueryError } from "@/components/common/query-error";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { WatchlistRow } from "@/components/watchlist/watchlist-row";
import { ROUTES } from "@/constants/routes";
import { useWatchlist } from "@/hooks/use-stocks";

const PREVIEW_SIZE = 5;

export function WatchlistPreview() {
  const watchlist = useWatchlist();

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          Watchlist
          {watchlist.isSuccess && watchlist.data.length > 0 && (
            <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground tabular-nums">
              {watchlist.data.length}
              <span className="sr-only"> symbols</span>
            </span>
          )}
        </CardTitle>
        <CardAction>
          <Link
            href={ROUTES.watchlist}
            className={buttonVariants({ variant: "ghost", size: "sm" })}
          >
            View all
            <ArrowRight />
          </Link>
        </CardAction>
      </CardHeader>

      <CardContent className="px-0">
        {watchlist.isPending ? (
          <ul className="divide-y" aria-busy>
            {Array.from({ length: 3 }, (_, index) => (
              <li key={index} className="flex justify-between px-4 py-3">
                <Skeleton className="h-4 w-14" />
                <Skeleton className="h-4 w-28" />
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
        ) : watchlist.data.length === 0 ? (
          <EmptyState
            compact
            icon={Star}
            title="Your watchlist is empty"
            description="Follow companies to see their live prices here."
            action={
              <Link href={ROUTES.watchlist} className={buttonVariants({ size: "lg" })}>
                Add a symbol
              </Link>
            }
          />
        ) : (
          <ul className="divide-y">
            {watchlist.data.slice(0, PREVIEW_SIZE).map((item) => (
              <WatchlistRow key={item.symbol} symbol={item.symbol} />
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
