import { formatDateTime, formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ExchangeRates } from "@/types/currency";

interface RatesAttributionProps {
  /** Currency to show the rate for; for USD the line just names the source. */
  currency: string;
  rates: ExchangeRates;
  className?: string;
}

/** "1 USD = ₹85.45 · Updated Dec 26, 2026 · Rates By Exchange Rate API" (attribution required by the provider). */
export function RatesAttribution({ currency, rates, className }: RatesAttributionProps) {
  const rate = rates.rates[currency];

  return (
    <p className={cn("text-xs text-muted-foreground", className)}>
      {currency !== "USD" && rate && (
        <>
          <span className="font-medium text-foreground">
            1 USD = {formatMoney(rate, currency, { precise: true })}
          </span>
          {" · "}
        </>
      )}
      Updated {formatDateTime(rates.updatedAt)}
      {rates.stale && " (saved copy, provider unavailable)"}
      {" · "}
      <a
        href={rates.attribution.url}
        target="_blank"
        rel="noopener noreferrer"
        className="underline underline-offset-2 hover:text-foreground"
      >
        Rates By Exchange Rate API
      </a>
    </p>
  );
}
