"use client";

import { useState, type CSSProperties } from "react";
import Link from "next/link";
import { Pause, Play } from "lucide-react";

import { ROUTES } from "@/constants/routes";
import { useMarketOverview } from "@/hooks/use-markets";
import { useMoney } from "@/hooks/use-money";
import { formatIndexLevel, formatSignedPercent } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { InstrumentQuote } from "@/types/markets";

/** NIFTY 50 / SENSEX are index points; the ETFs are prices. */
const isIndex = (quote: InstrumentQuote) => quote.symbol.startsWith("^");

function TickerItem({ quote, hidden }: { quote: InstrumentQuote; hidden?: boolean }) {
  const money = useMoney();
  const change = quote.changePercent ?? 0;

  return (
    <Link
      href={ROUTES.stock(quote.symbol)}
      tabIndex={hidden ? -1 : undefined}
      className="flex min-h-11 shrink-0 items-center gap-2 rounded-lg px-3 text-sm whitespace-nowrap transition-colors hover:bg-accent/60 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
    >
      <span className="font-semibold">{isIndex(quote) ? quote.name : quote.symbol}</span>
      <span className="tabular-nums text-muted-foreground">
        {quote.price === null
          ? "—"
          : isIndex(quote)
            ? formatIndexLevel(quote.price, quote.currency)
            : money.format(quote.price, quote.currency)}
      </span>
      {quote.changePercent !== null && (
        <span className={cn("font-medium tabular-nums", change > 0 && "text-gain", change < 0 && "text-loss")}>
          {change > 0 ? "▲" : change < 0 ? "▼" : ""} {formatSignedPercent(change)}
        </span>
      )}
    </Link>
  );
}

/**
 * Scrolling strip of the market quotes the app already loads (US index ETFs,
 * NIFTY 50, SENSEX). Moves with `transform` only, pauses on hover/focus and
 * with the pause button; with reduced motion it is a still, swipeable row.
 */
export function MarketTicker() {
  const overview = useMarketOverview();
  const [paused, setPaused] = useState(false);

  if (overview.isPending) {
    return <div className="h-12 animate-pulse rounded-2xl bg-card ring-1 ring-border" aria-hidden />;
  }

  const quotes = [...(overview.data?.etfs ?? []), ...(overview.data?.indices ?? [])].filter(
    (quote) => quote.price !== null,
  );

  // Nothing to show (provider down): the Market Status card already says why.
  if (quotes.length === 0) return null;

  return (
    <section
      aria-label="Market prices"
      className="group relative flex items-center overflow-hidden rounded-2xl bg-card elevation-card ring-1 ring-border"
    >
      <div
        className="relative min-w-0 flex-1 overflow-hidden motion-reduce:overflow-x-auto [mask-image:linear-gradient(90deg,transparent,black_2rem,black_calc(100%-2rem),transparent)]"
      >
        <div
          className={cn(
            "flex w-max animate-ticker py-0.5 group-focus-within:[animation-play-state:paused] group-hover:[animation-play-state:paused] motion-reduce:animate-none",
            paused && "[animation-play-state:paused]",
          )}
          style={{ "--ticker-duration": `${Math.max(20, quotes.length * 5)}s` } as CSSProperties}
        >
          {quotes.map((quote) => (
            <TickerItem key={quote.symbol} quote={quote} />
          ))}
          {/* Second copy for a seamless loop; hidden from assistive tech and the tab order. */}
          <div aria-hidden className="flex motion-reduce:hidden">
            {quotes.map((quote) => (
              <TickerItem key={`copy-${quote.symbol}`} quote={quote} hidden />
            ))}
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={() => setPaused((value) => !value)}
        aria-pressed={paused}
        aria-label={paused ? "Resume price ticker" : "Pause price ticker"}
        className="flex size-11 shrink-0 items-center justify-center border-l text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none motion-reduce:hidden"
      >
        {paused ? <Play className="size-4" aria-hidden /> : <Pause className="size-4" aria-hidden />}
      </button>
    </section>
  );
}
