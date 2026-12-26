"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";

import { formatMoney, type MoneyOptions } from "@/lib/format";
import { currencyService } from "@/services/currency.service";
import { useAuthStore } from "@/store/auth.store";

export const currencyKeys = {
  rates: ["currency", "rates"] as const,
};

/** Rates change once a day; the backend caches them until the provider's next update. */
export function useExchangeRates() {
  const signedIn = useAuthStore((s) => s.status === "authenticated");

  return useQuery({
    queryKey: currencyKeys.rates,
    queryFn: currencyService.getRates,
    enabled: signedIn,
    staleTime: 60 * 60 * 1000,
    refetchInterval: 60 * 60 * 1000,
    retry: 1,
  });
}

/** The signed-in user's display currency (USD until set). */
export function useDisplayCurrency(): string {
  return useAuthStore((s) => s.user?.displayCurrency ?? "USD");
}

export interface Money {
  displayCurrency: string;
  /** Amount in `from` (default USD) shown in the display currency. */
  format: (value: number | string | null | undefined, from?: string, options?: Omit<MoneyOptions, "rates">) => string;
  /** Amount shown in its own currency, unconverted (forms and the stock's own figures). */
  formatIn: (value: number | string | null | undefined, currency: string, options?: Omit<MoneyOptions, "rates" | "to">) => string;
  /** false while a non-USD display currency waits for its rates (amounts stay in their own currency meanwhile). */
  ratesReady: boolean;
}

/** The shared money formatter bound to the user's display currency and today's rates. */
export function useMoney(): Money {
  const displayCurrency = useDisplayCurrency();
  const { data } = useExchangeRates();
  const rates = data?.rates ?? null;

  return useMemo<Money>(
    () => ({
      displayCurrency,
      ratesReady: displayCurrency === "USD" || rates !== null,
      format: (value, from = "USD", options = {}) =>
        formatMoney(value, from, { to: displayCurrency, ...options, rates }),
      formatIn: (value, currency, options = {}) => formatMoney(value, currency, options),
    }),
    [displayCurrency, rates],
  );
}
