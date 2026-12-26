"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Plus } from "lucide-react";

import { FormAlert } from "@/components/auth/form-alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAddToWatchlist } from "@/hooks/use-stocks";
import { getApiErrorMessages } from "@/lib/api";
import {
  addSymbolSchema,
  type AddSymbolInput,
  type AddSymbolValues,
} from "@/lib/validations/watchlist";

interface AddSymbolFormProps {
  /** Symbols already tracked, to catch duplicates before the request. */
  existingSymbols: string[];
}

export function AddSymbolForm({ existingSymbols }: AddSymbolFormProps) {
  const addMutation = useAddToWatchlist();
  const [serverErrors, setServerErrors] = useState<string[]>([]);
  const [added, setAdded] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<AddSymbolInput, unknown, AddSymbolValues>({
    resolver: zodResolver(addSymbolSchema),
    defaultValues: { symbol: "" },
  });

  const onSubmit = async ({ symbol }: AddSymbolValues) => {
    setServerErrors([]);
    setAdded(null);

    if (existingSymbols.includes(symbol)) {
      setError("symbol", { message: `${symbol} is already in your watchlist` });
      return;
    }

    try {
      await addMutation.mutateAsync(symbol);
      setAdded(symbol);
      reset();
    } catch (error) {
      setServerErrors(getApiErrorMessages(error));
    }
  };

  const fieldError = errors.symbol?.message;

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
        <div className="flex-1 space-y-1.5">
          <label htmlFor="watchlist-symbol" className="sr-only">
            Stock symbol
          </label>
          <Input
            id="watchlist-symbol"
            placeholder="Add a symbol, e.g. AAPL"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={20}
            className="h-9 uppercase placeholder:normal-case"
            aria-invalid={Boolean(fieldError)}
            aria-describedby={fieldError ? "watchlist-symbol-error" : undefined}
            disabled={isSubmitting}
            {...register("symbol", { onChange: () => setAdded(null) })}
          />
          {fieldError && (
            <p id="watchlist-symbol-error" className="text-xs text-destructive">
              {fieldError}
            </p>
          )}
        </div>

        <Button type="submit" size="lg" disabled={isSubmitting}>
          {isSubmitting ? <Loader2 className="animate-spin" /> : <Plus />}
          Add to watchlist
        </Button>
      </div>

      <FormAlert messages={serverErrors} />
      {added && <FormAlert tone="info" messages={[`${added} added to your watchlist.`]} />}
    </form>
  );
}
