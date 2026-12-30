"use client";

import Link from "next/link";
import { AlertCircle, RotateCw, Trash2 } from "lucide-react";

import { PriceFlash } from "@/components/common/price-flash";
import { SymbolBadge } from "@/components/common/symbol-badge";
import { PriceChange } from "@/components/market/price-change";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ROUTES } from "@/constants/routes";
import { getErrorStatus, useStockQuote } from "@/hooks/use-stocks";
import { useMoney } from "@/hooks/use-money";
import { isIndianSymbol } from "@/lib/currency";
import { formatDateTime } from "@/lib/format";

interface WatchlistRowProps {
  symbol: string;
  /** Omit to render a read-only row (dashboard preview). */
  onRemove?: (symbol: string) => void;
}

/** Where today's price sits between the day's low and high (wide lists only). */
function DayRange({ low, high, price }: { low: number; high: number; price: number }) {
  if (!(high > low) || price < low || price > high) return null;

  const position = ((price - low) / (high - low)) * 100;

  return (
    <div className="hidden w-36 shrink-0 @2xl/card:block" title="Today's low to high">
      <div className="relative h-1 rounded-full bg-muted">
        <span
          aria-hidden
          className="absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary ring-2 ring-card"
          style={{ left: `${position}%` }}
        />
      </div>
      <p className="mt-1.5 flex justify-between text-[10px] text-muted-foreground">
        <span>Day low</span>
        <span>High</span>
      </p>
    </div>
  );
}

/** One watchlist entry. Each row loads its own quote, so one failure never breaks the list. */
export function WatchlistRow({ symbol, onRemove }: WatchlistRowProps) {
  const quote = useStockQuote(symbol);
  const money = useMoney();

  return (
    <li className="flex min-h-14 items-center gap-3 px-4 py-2.5 transition-colors hover:bg-muted/40">
      <Link
        href={ROUTES.stock(symbol)}
        className="group flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-lg focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        <SymbolBadge symbol={symbol} />
        <span className="truncate font-semibold underline-offset-4 transition-colors group-hover:text-primary group-hover:underline">
          {symbol}
        </span>
      </Link>

      {quote.isSuccess && <DayRange low={quote.data.low} high={quote.data.high} price={quote.data.price} />}

      <div className="flex min-w-0 flex-col items-end text-right text-sm @lg/card:flex-row @lg/card:items-center @lg/card:gap-4">
        {quote.isPending ? (
          <>
            <Skeleton className="h-4 w-16" />
            <Skeleton className="mt-1 h-3.5 w-24 @lg/card:mt-0" />
          </>
        ) : quote.isError ? (
          <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <AlertCircle className="size-3.5 text-destructive" aria-hidden />
            {getErrorStatus(quote.error) === 404
              ? "No market data"
              : isIndianSymbol(symbol)
                ? "Indian prices are temporarily unavailable"
                : "Quote unavailable"}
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
            <span
              className="font-semibold tabular-nums"
              title={quote.data.stale && quote.data.fetchedAt ? `Last saved price, ${formatDateTime(quote.data.fetchedAt)}` : undefined}
            >
              <PriceFlash value={quote.data.price}>
                {money.format(quote.data.price, quote.data.currency ?? "USD", { precise: true })}
              </PriceFlash>
              {quote.data.stale && <span className="ml-1 text-[10px] font-normal text-muted-foreground">saved</span>}
            </span>
            <PriceChange
              change={quote.data.change}
              changePercent={quote.data.changePercent}
              currency={quote.data.currency ?? "USD"}
              className="text-xs @lg/card:min-w-36 @lg/card:justify-end"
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
