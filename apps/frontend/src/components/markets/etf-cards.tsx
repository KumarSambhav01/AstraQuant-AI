"use client";

import Link from "next/link";

import { QuoteChange } from "@/components/markets/quote-change";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { ROUTES } from "@/constants/routes";
import { useMoney } from "@/hooks/use-money";
import { formatDateTime } from "@/lib/format";
import type { InstrumentQuote } from "@/types/markets";

/** SPY, QQQ, DIA, IWM: ETFs that track indices, never presented as the index itself. */
export function EtfCards({ etfs }: { etfs: InstrumentQuote[] }) {
  const money = useMoney();

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {etfs.map((etf) => (
        <Link
          key={etf.symbol}
          href={ROUTES.stock(etf.symbol)}
          className="rounded-xl focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          <Card className="h-full transition-colors hover:bg-accent/40">
            <CardContent className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold">{etf.symbol}</span>
                <Badge variant="secondary">ETF</Badge>
              </div>
              <p className="truncate text-xs text-muted-foreground" title={etf.name}>
                {etf.name}
              </p>
              <p className="text-2xl font-semibold tracking-tight tabular-nums">
                {money.format(etf.price, etf.currency)}
              </p>
              <QuoteChange
                change={etf.change}
                changePercent={etf.changePercent}
                currency={etf.currency}
                className="text-sm"
              />
              <p className="text-xs text-muted-foreground">
                {etf.tracks ? `Tracks the ${etf.tracks}` : "—"}
              </p>
              <p className="text-[11px] text-muted-foreground">
                {etf.asOf ? `As of ${formatDateTime(etf.asOf)}` : "Quote unavailable"}
                {etf.stale && " · last known"}
              </p>
            </CardContent>
          </Card>
        </Link>
      ))}
    </div>
  );
}
