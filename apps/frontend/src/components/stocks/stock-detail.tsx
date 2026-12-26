"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, FileSearch, SearchX } from "lucide-react";

import { QueryError } from "@/components/common/query-error";
import { SectionBoundary } from "@/components/common/section-boundary";
import { StaleNotice } from "@/components/markets/stale-notice";
import { CompanyNews } from "@/components/news/company-news";
import { PriceChange } from "@/components/market/price-change";
import { SetAlertDialog } from "@/components/notifications/set-alert-dialog";
import { TradingViewChart } from "@/components/stocks/tradingview-chart";
import { WatchlistToggleButton } from "@/components/stocks/watchlist-toggle-button";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ROUTES } from "@/constants/routes";
import { getErrorStatus, useStockQuote } from "@/hooks/use-stocks";
import { getApiErrorMessages } from "@/lib/api";
import { formatMoney } from "@/lib/format";
import { symbolSchema } from "@/lib/validations/watchlist";

function NotFoundState({ title, message }: { title: string; message: string }) {
  return (
    <Card>
      <CardContent className="flex flex-col items-center py-12 text-center">
        <div className="flex size-12 items-center justify-center rounded-xl bg-muted">
          <SearchX className="size-5 text-muted-foreground" />
        </div>
        <p className="mt-4 font-medium">{title}</p>
        <p className="mt-1 max-w-sm text-sm text-muted-foreground">{message}</p>
      </CardContent>
    </Card>
  );
}

const STATS = [
  { key: "open", label: "Open" },
  { key: "previousClose", label: "Previous close" },
  { key: "high", label: "Day high" },
  { key: "low", label: "Day low" },
] as const;

export function StockDetail({ symbol }: { symbol: string }) {
  const valid = symbolSchema.safeParse(symbol);
  const quote = useStockQuote(valid.success ? valid.data : "");

  const header = (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <Link
          href={ROUTES.watchlist}
          className={buttonVariants({ variant: "ghost", size: "sm", className: "-ml-2.5 mb-2" })}
        >
          <ArrowLeft />
          Watchlist
        </Link>
        <h1 className="truncate text-2xl font-semibold tracking-tight">{symbol}</h1>
      </div>
      {valid.success && quote.isSuccess && (
        <div className="flex flex-wrap gap-2">
          <Link href={ROUTES.researchCompany(valid.data)} className={buttonVariants({ variant: "outline" })}>
            <FileSearch />
            Research
          </Link>
          <SetAlertDialog symbol={valid.data} />
          <WatchlistToggleButton symbol={valid.data} />
        </div>
      )}
    </div>
  );

  let body: ReactNode;

  if (!valid.success) {
    body = (
      <NotFoundState
        title="Invalid symbol"
        message={valid.error.issues[0]?.message ?? "Check the symbol and try again."}
      />
    );
  } else if (quote.isPending) {
    body = (
      <Card>
        <CardContent className="space-y-6 py-2">
          <div className="space-y-2">
            <Skeleton className="h-9 w-40" />
            <Skeleton className="h-4 w-32" />
          </div>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {STATS.map((stat) => (
              <Skeleton key={stat.key} className="h-12" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  } else if (quote.isError) {
    body =
      getErrorStatus(quote.error) === 404 ? (
        <NotFoundState
          title="Symbol not found"
          message={getApiErrorMessages(quote.error)[0]}
        />
      ) : (
        <QueryError
          error={quote.error}
          onRetry={() => quote.refetch()}
          retrying={quote.isFetching}
        />
      );
  } else {
    const data = quote.data;

    body = (
      <div className="space-y-4">
        <Card>
          <CardContent className="py-2">
            <p className="text-4xl font-semibold tracking-tight tabular-nums">
              {formatMoney(data.price)}
            </p>
            <PriceChange
              change={data.change}
              changePercent={data.changePercent}
              className="mt-2 text-sm"
            />
            {data.stale && (
              <div className="mt-3">
                <StaleNotice>
                  Showing the last saved price: the market data provider is unavailable.
                </StaleNotice>
              </div>
            )}
            {data.timestamp > 0 && (
              <p className="mt-3 text-xs text-muted-foreground">
                As of {new Date(data.timestamp * 1000).toLocaleString()} · USD
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Today</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-2 gap-4 md:grid-cols-4">
              {STATS.map((stat) => (
                <div key={stat.key} className="rounded-lg border p-3">
                  <dt className="text-xs text-muted-foreground">{stat.label}</dt>
                  <dd className="mt-1 font-semibold tabular-nums">{formatMoney(data[stat.key])}</dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 p-4 md:p-6">
      {header}
      {body}
      {valid.success && !(quote.isError && getErrorStatus(quote.error) === 404) && (
        <>
          <SectionBoundary label="Chart">
            <TradingViewChart symbol={valid.data} />
          </SectionBoundary>
          <SectionBoundary label="Company news">
            <CompanyNews symbol={valid.data} />
          </SectionBoundary>
        </>
      )}
    </div>
  );
}
