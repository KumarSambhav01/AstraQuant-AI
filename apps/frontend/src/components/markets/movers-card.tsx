import Link from "next/link";
import { TrendingDown, TrendingUp } from "lucide-react";

import { QuoteChange } from "@/components/markets/quote-change";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ROUTES } from "@/constants/routes";
import { formatOptionalMoney } from "@/lib/format";
import type { InstrumentQuote, MarketMovers } from "@/types/markets";

function MoverList({
  title,
  icon: Icon,
  items,
  empty,
}: {
  title: string;
  icon: typeof TrendingUp;
  items: InstrumentQuote[];
  empty: string;
}) {
  return (
    <section aria-label={title}>
      <h3 className="mb-2 flex items-center gap-1.5 text-sm font-medium">
        <Icon className="size-4 text-muted-foreground" aria-hidden />
        {title}
      </h3>
      {items.length === 0 ? (
        <p className="rounded-lg border border-dashed p-4 text-center text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ul className="divide-y rounded-lg border">
          {items.map((item) => (
            <li key={item.symbol}>
              <Link
                href={ROUTES.stock(item.symbol)}
                className="flex items-center justify-between gap-3 px-3 py-2.5 transition-colors hover:bg-accent/50 focus-visible:bg-accent/50 focus-visible:outline-none"
              >
                <div className="min-w-0">
                  <p className="font-medium">{item.symbol}</p>
                  <p className="truncate text-xs text-muted-foreground">{item.name}</p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-sm font-medium tabular-nums">{formatOptionalMoney(item.price)}</p>
                  <QuoteChange change={item.change} changePercent={item.changePercent} className="text-xs" />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function MoversCard({ movers }: { movers: MarketMovers }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Top movers</CardTitle>
        <CardDescription>
          {movers.universeLabel}, by today&apos;s % change. Not a market-wide ranking.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          <MoverList title="Gainers" icon={TrendingUp} items={movers.gainers} empty="None of the 20 is up right now." />
          <MoverList title="Losers" icon={TrendingDown} items={movers.losers} empty="None of the 20 is down right now." />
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
