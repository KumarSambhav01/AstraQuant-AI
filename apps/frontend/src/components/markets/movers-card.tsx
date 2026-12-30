"use client";

import Link from "next/link";
import { ArrowRight, TrendingDown, TrendingUp } from "lucide-react";

import { SymbolBadge } from "@/components/common/symbol-badge";
import { QuoteChange } from "@/components/markets/quote-change";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ROUTES } from "@/constants/routes";
import { useMarketOverview } from "@/hooks/use-markets";
import { useMoney } from "@/hooks/use-money";
import { formatSignedPercent } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { InstrumentQuote, MarketMovers } from "@/types/markets";

function MoverList({
  title,
  icon: Icon,
  tone,
  items,
  empty,
}: {
  tone: "gain" | "loss";
  title: string;
  icon: typeof TrendingUp;
  items: InstrumentQuote[];
  empty: string;
}) {
  const money = useMoney();

  return (
    <section aria-label={title}>
      <h3 className="mb-2 flex items-center gap-1.5 text-sm font-medium">
        <Icon className={cn("size-4", tone === "gain" ? "text-gain" : "text-loss")} aria-hidden />
        {title}
      </h3>
      {items.length === 0 ? (
        <p className="rounded-lg border border-dashed p-4 text-center text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ul className="divide-y overflow-hidden rounded-xl border">
          {items.map((item) => (
            <li key={item.symbol}>
              <Link
                href={ROUTES.stock(item.symbol)}
                className="flex min-h-14 items-center justify-between gap-3 px-3 py-2.5 transition-colors hover:bg-accent/50 focus-visible:bg-accent/50 focus-visible:outline-none"
              >
                <SymbolBadge symbol={item.symbol} />
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{item.symbol}</p>
                  <p className="truncate text-xs text-muted-foreground">{item.name}</p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-sm font-medium tabular-nums">{money.format(item.price, item.currency)}</p>
                  <QuoteChange
                    change={item.change}
                    changePercent={item.changePercent}
                    currency={item.currency}
                    className="text-xs"
                  />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** `marketOpen` null = status unknown. */
export function MoversCard({ movers, marketOpen }: { movers: MarketMovers; marketOpen: boolean | null }) {
  const period = marketOpen === true ? "today" : marketOpen === false ? "the last trading day" : "the latest session";
  const upNow = marketOpen === true ? "is up right now" : `was up on ${period}`;
  const downNow = marketOpen === true ? "is down right now" : `was down on ${period}`;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Top movers</CardTitle>
        <CardDescription>
          {movers.universeLabel}, by % change {marketOpen === true ? "today" : `on ${period}`}. Not a market-wide ranking.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          <MoverList title="Gainers" tone="gain" icon={TrendingUp} items={movers.gainers} empty={`None of the 20 ${upNow}.`} />
          <MoverList title="Losers" tone="loss" icon={TrendingDown} items={movers.losers} empty={`None of the 20 ${downNow}.`} />
        </div>
        <details className="text-xs text-muted-foreground">
          <summary className="cursor-pointer select-none">Which companies?</summary>
          <p className="mt-2 leading-relaxed">{movers.universe.join(", ")}</p>
        </details>
        {movers.unavailableSymbols.length > 0 && (
          <p className="text-xs text-muted-foreground">
            No quote right now for {movers.unavailableSymbols.join(", ")}.
          </p>
        )}
      </CardContent>
    </Card>
  );
}

const TOP = 3;

/** Dashboard version: the three biggest moves each way, one line per company. */
export function TopMoversCard() {
  const overview = useMarketOverview();
  const money = useMoney();

  // The market tile already says when the overview can't load.
  if (overview.isError) return null;

  const movers = overview.data?.movers;
  const rows = [...(movers?.gainers.slice(0, TOP) ?? []), ...(movers?.losers.slice(0, TOP).reverse() ?? [])];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Top movers</CardTitle>
        <CardDescription>Among 20 large US companies{overview.data?.status?.isOpen === false && ", last trading day"}.</CardDescription>
        <CardAction>
          <Link href={ROUTES.markets} className={buttonVariants({ variant: "ghost", size: "sm" })}>
            Markets
            <ArrowRight />
          </Link>
        </CardAction>
      </CardHeader>
      <CardContent className="px-0">
        {overview.isPending ? (
          <div className="space-y-3 px-4" aria-busy>
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-8" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <p className="px-4 py-4 text-sm text-muted-foreground">No quotes right now.</p>
        ) : (
          <ul className="divide-y">
            {rows.map((item) => (
              <li key={item.symbol}>
                <Link
                  href={ROUTES.stock(item.symbol)}
                  className="flex min-h-12 items-center gap-3 px-4 py-2 transition-colors hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:outline-none"
                >
                  <SymbolBadge symbol={item.symbol} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{item.symbol}</span>
                    <span className="block truncate text-xs text-muted-foreground">{item.name}</span>
                  </span>
                  <span className="text-right">
                    <span className="block font-medium">{money.format(item.price, item.currency)}</span>
                    {item.changePercent !== null && (
                      <span
                        className={cn(
                          "text-xs font-medium",
                          item.changePercent > 0 && "text-gain",
                          item.changePercent < 0 && "text-loss",
                        )}
                      >
                        {formatSignedPercent(item.changePercent)}
                      </span>
                    )}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
