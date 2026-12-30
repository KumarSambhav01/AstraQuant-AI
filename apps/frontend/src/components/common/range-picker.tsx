import { cn } from "@/lib/utils";
import { PRICE_HISTORY_RANGES, type PriceHistoryRange } from "@/types/market";

/** 1M … 5Y pills above a chart. */
export function RangePicker({
  value,
  onChange,
  label = "Chart range",
}: {
  value: PriceHistoryRange;
  onChange: (range: PriceHistoryRange) => void;
  label?: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex shrink-0 gap-0.5 rounded-full bg-muted p-1">
      {PRICE_HISTORY_RANGES.map((option) => (
        <button
          key={option}
          type="button"
          role="radio"
          aria-checked={value === option}
          onClick={() => onChange(option)}
          className={cn(
            "h-7 rounded-full px-2.5 text-xs font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 pointer-coarse:h-9",
            value === option
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {option}
        </button>
      ))}
    </div>
  );
}
