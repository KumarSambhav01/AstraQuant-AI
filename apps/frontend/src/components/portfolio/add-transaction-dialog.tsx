"use client";

import { useRef, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Plus } from "lucide-react";

import { FormAlert } from "@/components/auth/form-alert";
import { FormField } from "@/components/auth/form-field";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { VoiceFillPanel } from "@/components/voice/voice-fill-panel";
import { useCreateTransaction } from "@/hooks/use-portfolio";
import {
  parseBuySell,
  parseCompany,
  parseNumberAnswer,
  useVoiceFormFiller,
  useVoiceFormRequest,
  type FillStep,
} from "@/hooks/use-voice-form-filler";
import { say } from "@/lib/voice/voice-talk";
import { getApiErrorMessages } from "@/lib/api";
import { currencyForSymbol } from "@/lib/currency";
import { cn } from "@/lib/utils";
import {
  createTransactionSchema,
  type CreateTransactionInput,
  type CreateTransactionValues,
} from "@/lib/validations/portfolio";
import type { CreateTransactionPayload, TransactionType } from "@/types/portfolio";

/** Local "YYYY-MM-DDTHH:mm" for a datetime-local input. */
function toLocalInputValue(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");

  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

const emptyValues = (): CreateTransactionInput => ({
  symbol: "",
  type: "BUY",
  quantity: "",
  price: "",
  fees: "",
  executedAt: toLocalInputValue(new Date()),
  notes: "",
});

type FieldName = keyof CreateTransactionInput;

/** Backend validation messages start with the DTO property name; route them to that field. */
function fieldForMessage(message: string): FieldName | null {
  if (/^unknown stock symbol/i.test(message)) return "symbol";
  if (/^cannot sell|insufficient|only .* held/i.test(message)) return "quantity";

  const field = /^(symbol|type|quantity|price|fees|executedAt|notes)\b/.exec(message)?.[1];

  return (field as FieldName | undefined) ?? null;
}

/** Questions asked by voice, in order (fees, date and notes keep their defaults). */
const VOICE_STEPS: FillStep[] = [
  {
    field: "type",
    question: { en: "Did you buy or sell?", hi: "आपने ख़रीदा या बेचा?" },
    isMissing: (values) => values.typeConfirmed !== "yes",
    parse: parseBuySell,
  },
  {
    field: "symbol",
    question: { en: "Which company?", hi: "कौन सी कंपनी?" },
    isMissing: (values) => !values.symbol?.trim(),
    parse: parseCompany,
  },
  {
    field: "quantity",
    question: { en: "How many shares?", hi: "कितने शेयर?" },
    isMissing: (values) => !values.quantity?.trim(),
    parse: parseNumberAnswer,
  },
  {
    field: "price",
    question: { en: "What was the price of one share?", hi: "एक शेयर की कीमत क्या थी?" },
    isMissing: (values) => !values.price?.trim(),
    parse: parseNumberAnswer,
  },
];

const TYPES: { value: TransactionType; label: string }[] = [
  { value: "BUY", label: "Buy" },
  { value: "SELL", label: "Sell" },
];

export function AddTransactionDialog() {
  const [open, setOpen] = useState(false);
  const createMutation = useCreateTransaction();
  const [serverErrors, setServerErrors] = useState<string[]>([]);

  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    setValue,
    getValues,
    trigger,
    getFieldState,
    formState: { errors, isSubmitting },
  } = useForm<CreateTransactionInput, unknown, CreateTransactionValues>({
    resolver: zodResolver(createTransactionSchema),
    defaultValues: emptyValues(),
  });

  // The stock's own currency: INR for NSE (.NS) / BSE (.BO), USD for US. The backend stores the same.
  const typedSymbol = useWatch({ control, name: "symbol" });
  const currency = currencyForSymbol(typedSymbol.trim().toUpperCase());

  const openDialog = () => {
    reset(emptyValues());
    setServerErrors([]);
    setOpen(true);
  };

  // ------------------------------------------------ filling in by voice
  const saveRef = useRef<HTMLButtonElement>(null);
  /** Buy/sell was actually said (the form's default BUY is not taken as an answer). */
  const typeConfirmed = useRef(false);

  const filler = useVoiceFormFiller({
    form: "transaction",
    steps: VOICE_STEPS,
    getValues: () => ({ ...getValues(), typeConfirmed: typeConfirmed.current ? "yes" : "no" }),
    setValue: (field, value) => {
      if (field === "type") typeConfirmed.current = true;
      setValue(field as FieldName, value, { shouldDirty: true });
    },
    validateField: async (field) => {
      await trigger(field as FieldName);

      return getFieldState(field as FieldName).error?.message ?? null;
    },
    prefillValues: (prefill) => {
      if (prefill.type) typeConfirmed.current = true;

      return {
        ...(prefill.type ? { type: prefill.type } : {}),
        ...(prefill.symbol ? { symbol: prefill.symbol } : {}),
        ...(prefill.quantity ? { quantity: prefill.quantity } : {}),
        ...(prefill.price ? { price: prefill.price } : {}),
      };
    },
    summary: (values, language, names) => {
      const symbol = values.symbol.trim().toUpperCase();
      const company = names.symbol ?? symbol;
      const money = currencyForSymbol(symbol) === "INR" ? say(language, "rupees", "रुपये") : say(language, "dollars", "डॉलर");
      const buying = values.type === "BUY";

      return say(
        language,
        `${buying ? "Buy" : "Sell"} ${values.quantity} shares of ${company}, at ${values.price} ${money} each, dated now.`,
        `${company} के ${values.quantity} शेयर, ${values.price} ${money} प्रति शेयर पर ${buying ? "ख़रीदे" : "बेचे"}, आज की तारीख़ में।`,
      );
    },
    focusSave: () => saveRef.current?.focus(),
  });

  useVoiceFormRequest("transaction", (request) => {
    typeConfirmed.current = false;
    openDialog();
    void filler.start(request);
  });

  const onSubmit = async (values: CreateTransactionValues) => {
    setServerErrors([]);

    // Amounts stay strings; the local date/time becomes an ISO instant.
    const payload: CreateTransactionPayload = {
      symbol: values.symbol,
      type: values.type,
      quantity: values.quantity,
      price: values.price,
      executedAt: new Date(values.executedAt).toISOString(),
      ...(values.fees ? { fees: values.fees } : {}),
      ...(values.notes ? { notes: values.notes } : {}),
    };

    try {
      await createMutation.mutateAsync(payload);
      filler.stop();
      setOpen(false);
    } catch (error) {
      const unmatched: string[] = [];
      const messages = getApiErrorMessages(error);

      filler.readErrors(messages);

      for (const message of messages) {
        const field = fieldForMessage(message);

        if (field) setError(field, { message });
        else unmatched.push(message);
      }

      setServerErrors(unmatched);
    }
  };

  const inputProps = (name: FieldName) => ({
    id: `tx-${name}`,
    "aria-invalid": Boolean(errors[name]),
    "aria-describedby": errors[name] ? `tx-${name}-error` : undefined,
    disabled: isSubmitting,
  });

  return (
    <>
      <Button onClick={openDialog}>
        <Plus />
        Add transaction
      </Button>

      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (!next && !isSubmitting) {
            filler.stop();
            setOpen(false);
          }
        }}
      >
        <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Add transaction</DialogTitle>
            <DialogDescription>
              Record a buy or sell. Enter price and fees in the stock&apos;s own currency (USD for US stocks, INR for
              NSE .NS and BSE .BO).
            </DialogDescription>
          </DialogHeader>

          <form noValidate onSubmit={handleSubmit(onSubmit, (fieldErrors) => {
            // Validation errors after the Save tap are read aloud while filling by voice.
            filler.readErrors(Object.values(fieldErrors).map((e) => e?.message ?? "").filter(Boolean));
          })} className="space-y-4">
            <VoiceFillPanel filler={filler} />

            <Controller
              control={control}
              name="type"
              render={({ field }) => (
                <div role="radiogroup" aria-label="Transaction type" className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
                  {TYPES.map((option) => {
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
                          "h-8 rounded-md text-sm font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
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

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField id="tx-symbol" label="Symbol" error={errors.symbol?.message}>
                <Input
                  {...inputProps("symbol")}
                  placeholder="AAPL or RELIANCE.NS"
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  maxLength={20}
                  className="uppercase placeholder:normal-case"
                  {...register("symbol")}
                />
              </FormField>

              <FormField id="tx-executedAt" label="Date and time" error={errors.executedAt?.message}>
                <Input
                  {...inputProps("executedAt")}
                  type="datetime-local"
                  max={toLocalInputValue(new Date())}
                  {...register("executedAt")}
                />
              </FormField>

              <FormField id="tx-quantity" label="Quantity" error={errors.quantity?.message}>
                <Input
                  {...inputProps("quantity")}
                  inputMode="decimal"
                  placeholder="10"
                  autoComplete="off"
                  {...register("quantity")}
                />
              </FormField>

              <FormField id="tx-price" label={`Price per share (${currency})`} error={errors.price?.message}>
                <Input
                  {...inputProps("price")}
                  inputMode="decimal"
                  placeholder="187.25"
                  autoComplete="off"
                  {...register("price")}
                />
              </FormField>

              <FormField id="tx-fees" label={`Fees (${currency}, optional)`} error={errors.fees?.message}>
                <Input
                  {...inputProps("fees")}
                  inputMode="decimal"
                  placeholder="0"
                  autoComplete="off"
                  {...register("fees")}
                />
              </FormField>
            </div>

            <FormField id="tx-notes" label="Notes (optional)" error={errors.notes?.message}>
              <Textarea
                {...inputProps("notes")}
                rows={2}
                maxLength={500}
                placeholder="Why you made this trade"
                {...register("notes")}
              />
            </FormField>

            <FormAlert messages={serverErrors} />

            <DialogFooter>
              <DialogClose render={<Button type="button" variant="outline" disabled={isSubmitting} />}>
                Cancel
              </DialogClose>
              <Button
                ref={saveRef}
                type="submit"
                disabled={isSubmitting}
                size={filler.active ? "lg" : "default"}
                className={cn(filler.active && "h-14 px-8 text-base")}
              >
                {isSubmitting && <Loader2 className="animate-spin" />}
                Save transaction
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
