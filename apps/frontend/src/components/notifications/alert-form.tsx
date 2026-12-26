"use client";

import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { BellPlus, Loader2 } from "lucide-react";

import { FormAlert } from "@/components/auth/form-alert";
import { FormField } from "@/components/auth/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCreateAlert } from "@/hooks/use-notifications";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useStockQuote } from "@/hooks/use-stocks";
import { getApiErrorMessages } from "@/lib/api";
import { useMoney } from "@/hooks/use-money";
import { currencyForSymbol } from "@/lib/currency";
import { cn } from "@/lib/utils";
import {
  createAlertSchema,
  type CreateAlertInput,
  type CreateAlertValues,
} from "@/lib/validations/alerts";
import { symbolSchema } from "@/lib/validations/watchlist";
import type { AlertDirection, PriceAlert } from "@/types/notifications";

const DIRECTIONS: { value: AlertDirection; label: string }[] = [
  { value: "above", label: "Rises to or above" },
  { value: "below", label: "Falls to or below" },
];

type FieldName = keyof CreateAlertInput;

/** Backend messages start with the DTO property name; route them to that field. */
function fieldForMessage(message: string): FieldName | null {
  if (/^unknown stock symbol/i.test(message)) return "symbol";

  const field = /^(symbol|direction|targetPrice)\b/.exec(message)?.[1];

  return (field as FieldName | undefined) ?? null;
}

export const ALERT_CHECK_NOTE =
  "Alerts are checked about every 5 minutes while the app is running, and fire once.";

interface AlertFormProps {
  /** Fixed symbol (stock page); otherwise the user types one. */
  symbol?: string;
  idPrefix: string;
  onCreated?: (alert: PriceAlert) => void;
  onCancel?: () => void;
}

export function AlertForm({ symbol, idPrefix, onCreated, onCancel }: AlertFormProps) {
  const createMutation = useCreateAlert();
  const [serverErrors, setServerErrors] = useState<string[]>([]);
  const [result, setResult] = useState<PriceAlert | null>(null);

  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<CreateAlertInput, unknown, CreateAlertValues>({
    resolver: zodResolver(createAlertSchema),
    defaultValues: { symbol: symbol ?? "", direction: "above", targetPrice: "" },
  });

  const typedSymbol = useWatch({ control, name: "symbol" });
  const direction = useWatch({ control, name: "direction" });
  const targetText = useWatch({ control, name: "targetPrice" });

  // Show the current price for whatever symbol is entered (debounced).
  const debouncedSymbol = useDebouncedValue(typedSymbol, 400);
  const parsedSymbol = symbolSchema.safeParse(symbol ?? debouncedSymbol);
  const quote = useStockQuote(parsedSymbol.success ? parsedSymbol.data : "");
  const price = quote.data?.price;
  // Targets are in the stock's own currency (INR for .NS/.BO), like the quote.
  const stockCurrency =
    quote.data?.currency ?? currencyForSymbol(parsedSymbol.success ? parsedSymbol.data : "");
  const money = useMoney();
  const target = Number(targetText);
  const alreadyMet =
    typeof price === "number" &&
    targetText.trim() !== "" &&
    Number.isFinite(target) &&
    target > 0 &&
    (direction === "above" ? price >= target : price <= target);

  const onSubmit = async (values: CreateAlertValues) => {
    setServerErrors([]);
    setResult(null);

    try {
      const alert = await createMutation.mutateAsync(values);

      setResult(alert);
      reset({ symbol: symbol ?? "", direction: values.direction, targetPrice: "" });
      onCreated?.(alert);
    } catch (error) {
      const unmatched: string[] = [];

      for (const message of getApiErrorMessages(error)) {
        const field = fieldForMessage(message);

        if (field && !(field === "symbol" && symbol)) setError(field, { message });
        else unmatched.push(message);
      }

      setServerErrors(unmatched);
    }
  };

  const inputProps = (name: FieldName) => ({
    id: `${idPrefix}-${name}`,
    "aria-invalid": Boolean(errors[name]),
    "aria-describedby": errors[name] ? `${idPrefix}-${name}-error` : undefined,
    disabled: isSubmitting,
  });

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        {symbol ? (
          <div className="space-y-1.5">
            <p className="text-sm font-medium">Symbol</p>
            <p className="flex h-8 items-center text-sm font-semibold">{symbol}</p>
          </div>
        ) : (
          <FormField id={`${idPrefix}-symbol`} label="Symbol" error={errors.symbol?.message}>
            <Input
              {...inputProps("symbol")}
              placeholder="AAPL or TCS.NS"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              maxLength={20}
              className="uppercase placeholder:normal-case"
              {...register("symbol")}
            />
          </FormField>
        )}

        <div className="space-y-1.5">
          <p className="text-sm font-medium">Current price</p>
          <p className="flex h-8 items-center text-sm tabular-nums" aria-live="polite">
            {!parsedSymbol.success ? (
              <span className="text-muted-foreground">Enter a symbol</span>
            ) : quote.isPending ? (
              <span className="text-muted-foreground">Loading…</span>
            ) : quote.isError ? (
              <span className="text-muted-foreground">Unavailable</span>
            ) : (
              <span className="font-semibold">
                {money.formatIn(quote.data.price, quote.data.currency ?? "USD", { precise: true })}
              </span>
            )}
          </p>
        </div>
      </div>

      <Controller
        control={control}
        name="direction"
        render={({ field }) => (
          <div
            role="radiogroup"
            aria-label="Alert when the price"
            className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1"
          >
            {DIRECTIONS.map((option) => {
              const selected = field.value === option.value;

              return (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  disabled={isSubmitting}
                  onClick={() => field.onChange(option.value)}
                  className={cn(
                    "h-8 rounded-md px-2 text-sm font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                    selected
                      ? "bg-background text-foreground shadow-sm dark:bg-input/50"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        )}
      />

      <FormField
        id={`${idPrefix}-targetPrice`}
        label={`Target price (${stockCurrency})`}
        error={errors.targetPrice?.message}
      >
        <Input
          {...inputProps("targetPrice")}
          inputMode="decimal"
          placeholder={typeof price === "number" ? price.toFixed(2) : "200.00"}
          autoComplete="off"
          {...register("targetPrice")}
        />
      </FormField>

      {alreadyMet && (
        <FormAlert
          tone="info"
          messages={[
            `The price is already ${direction === "above" ? "at or above" : "at or below"} this target, so the alert will fire right away.`,
          ]}
        />
      )}

      <FormAlert messages={serverErrors} />

      {result && !isSubmitting && (
        <p role="status" className="text-sm text-muted-foreground">
          {result.status === "triggered"
            ? `Alert for ${result.symbol} fired right away at ${money.formatIn(result.triggeredPrice, result.currency ?? "USD", { precise: true })}. See your notifications.`
            : `Alert saved: ${result.symbol} ${result.direction === "above" ? "at or above" : "at or below"} ${money.formatIn(result.targetPrice, result.currency ?? "USD", { precise: true })}.`}
        </p>
      )}

      <p className="text-xs text-muted-foreground">{ALERT_CHECK_NOTE}</p>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        {onCancel && (
          <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting}>
            Close
          </Button>
        )}
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? <Loader2 className="animate-spin" /> : <BellPlus />}
          Create alert
        </Button>
      </div>
    </form>
  );
}
