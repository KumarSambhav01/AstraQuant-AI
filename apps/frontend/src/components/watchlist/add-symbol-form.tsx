"use client";

import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Plus } from "lucide-react";

import { FormAlert } from "@/components/auth/form-alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { VoiceFillPanel } from "@/components/voice/voice-fill-panel";
import { useAddToWatchlist } from "@/hooks/use-stocks";
import { parseCompany, useVoiceFormFiller, useVoiceFormRequest } from "@/hooks/use-voice-form-filler";
import { cn } from "@/lib/utils";
import { getApiErrorMessages } from "@/lib/api";
import {
  addSymbolSchema,
  type AddSymbolInput,
  type AddSymbolValues,
} from "@/lib/validations/watchlist";
import { celebrateSave } from "@/lib/celebrate";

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
    setValue,
    getValues,
    trigger,
    getFieldState,
    formState: { errors, isSubmitting },
  } = useForm<AddSymbolInput, unknown, AddSymbolValues>({
    resolver: zodResolver(addSymbolSchema),
    defaultValues: { symbol: "" },
  });

  // ------------------------------------------------ filling in by voice
  const saveRef = useRef<HTMLButtonElement>(null);

  const filler = useVoiceFormFiller({
    form: "watchlist",
    steps: [
      {
        field: "symbol",
        question: { en: "Which company should I add to your watchlist?", hi: "वॉचलिस्ट में कौन सी कंपनी जोड़ूं?" },
        isMissing: (values) => !values.symbol?.trim(),
        parse: parseCompany,
      },
    ],
    getValues: () => getValues(),
    setValue: (_field, value) => {
      setAdded(null);
      setValue("symbol", value, { shouldDirty: true });
    },
    validateField: async () => {
      await trigger("symbol");

      const error = getFieldState("symbol").error?.message;
      if (error) return error;

      const symbol = getValues("symbol").trim().toUpperCase();

      return existingSymbols.includes(symbol) ? `${symbol} is already in your watchlist` : null;
    },
    prefillValues: (prefill): Record<string, string> => (prefill.symbol ? { symbol: prefill.symbol } : {}),
    summary: (values, names) => {
      const company = names.symbol ?? values.symbol.trim().toUpperCase();

      return { en: `Add ${company} to your watchlist.`, hi: `${company} को आपकी वॉचलिस्ट में जोड़ना है।` };
    },
    focusSave: () => saveRef.current?.focus(),
  });

  useVoiceFormRequest("watchlist", (request) => {
    reset({ symbol: "" });
    setServerErrors([]);
    void filler.start(request);
  });

  const onSubmit = async ({ symbol }: AddSymbolValues) => {
    setServerErrors([]);
    setAdded(null);

    if (existingSymbols.includes(symbol)) {
      setError("symbol", { message: `${symbol} is already in your watchlist` });
      filler.readErrors([`${symbol} is already in your watchlist`]);
      return;
    }

    try {
      await addMutation.mutateAsync(symbol);
      setAdded(symbol);
      filler.stop();
      celebrateSave(`${symbol} added`);
      reset();
    } catch (error) {
      const messages = getApiErrorMessages(error);

      filler.readErrors(messages);
      setServerErrors(messages);
    }
  };

  const fieldError = errors.symbol?.message;

  return (
    <form
      noValidate
      onSubmit={handleSubmit(onSubmit, (fieldErrors) =>
        filler.readErrors(Object.values(fieldErrors).map((e) => e?.message ?? "").filter(Boolean)),
      )}
      className="space-y-3"
    >
      <VoiceFillPanel filler={filler} />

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

        <Button
          ref={saveRef}
          type="submit"
          size="lg"
          disabled={isSubmitting}
          className={cn(filler.active && "h-14 px-8 text-base")}
        >
          {isSubmitting ? <Loader2 className="animate-spin" /> : <Plus />}
          Add to watchlist
        </Button>
      </div>

      <FormAlert messages={serverErrors} />
      {added && <FormAlert tone="info" messages={[`${added} added to your watchlist.`]} />}
    </form>
  );
}
