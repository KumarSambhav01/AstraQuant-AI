"use client";

import { useEffect, useRef, useState } from "react";

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useMoney } from "@/hooks/use-money";
import type { MoneyOptions } from "@/lib/format";
import { cn } from "@/lib/utils";

interface AmountProps {
  /** The full amount, e.g. "−₹4,10,250.00". Sign, symbol and digits never wrap apart. */
  full: string;
  /** Shown when the full amount does not fit, e.g. "−₹4.10 L". */
  short?: string;
  className?: string;
}

/**
 * One amount on one line. It takes the width the full amount needs, shrinks
 * with its container, and when the full amount no longer fits it shows the
 * short form instead (never wrapped, cut or overlapping). The full amount
 * stays available on hover, on tap and to screen readers.
 */
export function Amount({ full, short, className }: AmountProps) {
  const boxRef = useRef<HTMLSpanElement>(null);
  const measureRef = useRef<HTMLSpanElement>(null);
  const [fullWidth, setFullWidth] = useState<number | null>(null);
  const [fits, setFits] = useState(true);

  useEffect(() => {
    const box = boxRef.current;
    const measure = measureRef.current;
    if (!box || !measure || !short || short === full) return;

    const check = () => {
      const needed = Math.ceil(measure.getBoundingClientRect().width);

      setFullWidth(needed);
      setFits(box.clientWidth + 0.5 >= needed);
    };

    check();
    const observer = new ResizeObserver(check);

    observer.observe(box);
    observer.observe(measure);

    return () => observer.disconnect();
  }, [full, short]);

  const compact = Boolean(short) && short !== full && !fits;

  return (
    <span
      ref={boxRef}
      data-slot="amount"
      className={cn("relative inline-block max-w-full min-w-0 shrink align-bottom whitespace-nowrap tabular-nums", className)}
      // Wants the full amount's width; the container may give it less (then the short form shows).
      style={fullWidth !== null ? { width: fullWidth } : undefined}
    >
      {/* Invisible copy of the full amount: its width decides whether it fits. */}
      {short && short !== full && (
        <span ref={measureRef} aria-hidden className="pointer-events-none invisible absolute top-0 left-0 whitespace-nowrap">
          {full}
        </span>
      )}

      {compact ? (
        <Popover>
          <PopoverTrigger
            openOnHover
            delay={150}
            aria-label={full}
            title={full}
            className="cursor-help rounded-sm whitespace-nowrap underline decoration-dotted decoration-from-font underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            {short}
          </PopoverTrigger>
          <PopoverContent className="px-2.5 py-1.5 text-sm font-semibold whitespace-nowrap tabular-nums">
            {full}
          </PopoverContent>
        </Popover>
      ) : (
        full
      )}
    </span>
  );
}

interface MoneyProps {
  value: number | string | null | undefined;
  /** Currency of `value` (default USD); shown in the display currency. */
  from?: string;
  /** Keep the value's own currency (no conversion). */
  own?: boolean;
  options?: Omit<MoneyOptions, "rates" | "to" | "short" | "withOriginal">;
  className?: string;
}

/** A money amount in the display currency that fits its space (see Amount). */
export function Money({ value, from = "USD", own = false, options = {}, className }: MoneyProps) {
  const money = useMoney();
  const format = own
    ? (extra: Partial<MoneyOptions> = {}) => money.formatIn(value, from, { ...options, ...extra })
    : (extra: Partial<MoneyOptions> = {}) => money.format(value, from, { ...options, ...extra });
  const full = format();

  return <Amount full={full} short={full === "—" ? undefined : format({ short: true })} className={className} />;
}

/**
 * A per-share price in the display currency, with the stock's own-currency
 * price on a second, smaller line when they differ.
 */
export function PriceWithOriginal({
  value,
  currency,
  className,
}: {
  value: string | number | null;
  currency: string;
  className?: string;
}) {
  const money = useMoney();
  const converted = money.format(value, currency, { precise: true });
  const original = money.formatIn(value, currency, { precise: true });
  const differs = value !== null && converted !== original;

  return (
    <span className={cn("inline-flex max-w-full min-w-0 flex-col items-end leading-tight", className)}>
      <Money value={value} from={currency} options={{ precise: true }} />
      {differs && <Money value={value} from={currency} own options={{ precise: true }} className="text-xs text-muted-foreground" />}
    </span>
  );
}
