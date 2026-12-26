import { PriceChange } from "@/components/market/price-change";

/** Day change, or "—" when the quote is unavailable. */
export function QuoteChange({
  change,
  changePercent,
  currency = "USD",
  className,
}: {
  change: number | null;
  changePercent: number | null;
  /** Currency of `change`. */
  currency?: string;
  className?: string;
}) {
  if (change === null || changePercent === null) {
    return <span className={className ?? "text-muted-foreground"}>—</span>;
  }

  return <PriceChange change={change} changePercent={changePercent} currency={currency} className={className} />;
}
