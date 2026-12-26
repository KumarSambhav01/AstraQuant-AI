"use client";

import { useMemo, useState } from "react";
import { Check, ChevronsUpDown, Coins } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { RatesAttribution } from "@/components/currency/rates-attribution";
import { getApiErrorMessages } from "@/lib/api";
import { currencyName } from "@/lib/currency";
import { cn } from "@/lib/utils";
import { useDisplayCurrency, useExchangeRates } from "@/hooks/use-money";
import { useAuthStore } from "@/store/auth.store";

/** USD and INR first, then every other code the rate provider returns, A–Z. */
const PINNED = ["USD", "INR"];

interface CurrencyPickerProps {
  /** "compact" for the navbar (code only), "full" for Settings (code and name). */
  variant?: "compact" | "full";
  className?: string;
}

/**
 * Searchable list of every currency in today's rates. Choosing one saves it
 * to the user's profile; every amount in the app is then shown in it.
 */
export function CurrencyPicker({ variant = "compact", className }: CurrencyPickerProps) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const current = useDisplayCurrency();
  const updateProfile = useAuthStore((s) => s.updateProfile);
  const rates = useExchangeRates();

  const codes = useMemo(() => {
    const all = Object.keys(rates.data?.rates ?? {});
    const rest = all.filter((c) => !PINNED.includes(c)).sort();

    return [...PINNED.filter((c) => c === "USD" || all.includes(c)), ...rest];
  }, [rates.data]);

  const choose = async (code: string) => {
    setOpen(false);

    if (code === current) return;

    setSaving(true);

    try {
      await updateProfile({ displayCurrency: code });
      toast.success(`Amounts are now shown in ${code}`);
    } catch (error) {
      toast.error(getApiErrorMessages(error)[0] ?? "Could not change the currency");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            variant={variant === "full" ? "outline" : "ghost"}
            size={variant === "full" ? "default" : "sm"}
            className={cn(variant === "full" ? "w-full justify-between sm:w-72" : "gap-1.5 px-2", className)}
            disabled={saving}
            aria-label={`Display currency: ${current}. Change currency`}
          />
        }
      >
        {variant === "full" ? (
          <>
            <span className="truncate">
              <span className="font-medium">{current}</span>
              <span className="ml-2 text-muted-foreground">{currencyName(current)}</span>
            </span>
            <ChevronsUpDown className="size-4 opacity-60" />
          </>
        ) : (
          <>
            <Coins className="size-4" />
            <span className="text-xs font-semibold">{current}</span>
          </>
        )}
      </PopoverTrigger>

      <PopoverContent align="end" sideOffset={8} className="w-[min(20rem,calc(100vw-1rem))] p-0">
        <Command
          // Search by code or name ("inr", "rupee").
          filter={(value, search) => (value.toLowerCase().includes(search.toLowerCase()) ? 1 : 0)}
        >
          <CommandInput placeholder="Search currency…" aria-label="Search currency" />
          <CommandList className="max-h-72">
            {rates.isPending ? (
              <p className="px-3 py-6 text-center text-sm text-muted-foreground">Loading currencies…</p>
            ) : rates.isError ? (
              <div className="space-y-2 px-3 py-4 text-center text-sm">
                <p className="text-muted-foreground">Exchange rates are unavailable right now.</p>
                <Button size="sm" variant="outline" onClick={() => void rates.refetch()}>
                  Try again
                </Button>
              </div>
            ) : (
              <>
                <CommandEmpty>No currency found.</CommandEmpty>
                <CommandGroup>
                  {codes.map((code) => (
                    <CommandItem
                      key={code}
                      value={`${code} ${currencyName(code)}`}
                      onSelect={() => void choose(code)}
                    >
                      <span className="w-10 font-medium">{code}</span>
                      <span className="truncate text-muted-foreground">{currencyName(code)}</span>
                      <Check className={cn("ml-auto size-4", code === current ? "opacity-100" : "opacity-0")} />
                    </CommandItem>
                  ))}
                </CommandGroup>
              </>
            )}
          </CommandList>
        </Command>
        {rates.data && (
          <div className="border-t px-3 py-2">
            <RatesAttribution currency={current} rates={rates.data} />
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
