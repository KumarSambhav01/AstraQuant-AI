import { PriceChange } from "@/components/market/price-change";

/** Day change, or "—" when the quote is unavailable. */
export function QuoteChange({
  change,
  changePercent,
  className,
}: {
  change: number | null;
  changePercent: number | null;
  className?: string;
}) {
  if (change === null || changePercent === null) {
    return <span className={className ?? "text-muted-foreground"}>—</span>;
  }

  return <PriceChange change={change} changePercent={changePercent} className={className} />;
}
