"use client";

import Link from "next/link";
import { AlertCircle, RotateCw, Trash2 } from "lucide-react";

import { PriceChange } from "@/components/market/price-change";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ROUTES } from "@/constants/routes";
import { getErrorStatus, useStockQuote } from "@/hooks/use-stocks";
import { useMoney } from "@/hooks/use-money";

interface WatchlistRowProps {
  symbol: string;
  /** Omit to render a read-only row (dashboard preview). */
  onRemove?: (symbol: string) => void;
}

/** One watchlist entry. Each row loads its own quote, so one failure never breaks the list. */
export function WatchlistRow({ symbol, onRemove }: WatchlistRowProps) {
  const quote = useStockQuote(symbol);
  const money = useMoney();

  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <Link
        href={ROUTES.stock(symbol)}
        className="min-w-0 flex-1 truncate font-medium hover:underline underline-offset-4"
      >
        {symbol}
      </Link>

      <div className="flex min-w-0 flex-col items-end text-right text-sm sm:flex-row sm:items-center sm:gap-4">
        {quote.isPending ? (
          <>
            <Skeleton className="h-4 w-16" />
            <Skeleton className="mt-1 h-3.5 w-24 sm:mt-0" />
          </>
        ) : quote.isError ? (
          <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <AlertCircle className="size-3.5 text-destructive" aria-hidden />
            {getErrorStatus(quote.error) === 404 ? "No market data" : "Quote unavailable"}
            <Button
              variant="ghost"
              size="icon-xs"
              onClick={() => quote.refetch()}
              disabled={quote.isFetching}
              aria-label={`Retry quote for ${symbol}`}
            >
              <RotateCw className={quote.isFetching ? "animate-spin" : undefined} />
            </Button>
          </span>
        ) : (
          <>
            <span className="font-semibold tabular-nums">
              {money.format(quote.data.price, quote.data.currency ?? "USD", { precise: true })}
            </span>
            <PriceChange
              change={quote.data.change}
              changePercent={quote.data.changePercent}
              currency={quote.data.currency ?? "USD"}
              className="text-xs sm:min-w-36 sm:justify-end"
            />
          </>
        )}
      </div>

      {onRemove && (
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => onRemove(symbol)}
          aria-label={`Remove ${symbol} from watchlist`}
          className="text-muted-foreground hover:text-destructive"
        >
          <Trash2 />
        </Button>
      )}
    </li>
  );
}
