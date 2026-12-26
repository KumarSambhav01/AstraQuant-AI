import { z } from "zod";

import { symbolSchema } from "@/lib/validations/watchlist";

/** Mirrors backend IsDecimalString: up to 15 integer digits, `maxDecimals` fraction digits. */
const decimalPattern = (maxDecimals: number) =>
  new RegExp(`^\\d{1,15}(\\.\\d{1,${maxDecimals}})?$`);

/** Kept as a string end to end so no precision is lost before the backend's decimal.js. */
const positiveDecimal = (field: string, maxDecimals: number) =>
  z
    .string()
    .trim()
    .min(1, `Enter the ${field.toLowerCase()}`)
    .regex(
      decimalPattern(maxDecimals),
      `${field} must be a number with at most ${maxDecimals} decimal places`,
    )
    .refine((value) => /[1-9]/.test(value), {
      message: `${field} must be greater than 0`,
    });

/** Value of a <input type="datetime-local">, e.g. "2026-12-01T14:30". */
const DATETIME_LOCAL = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/;

export const createTransactionSchema = z.object({
  symbol: symbolSchema,
  type: z.enum(["BUY", "SELL"]),
  quantity: positiveDecimal("Quantity", 8),
  price: positiveDecimal("Price", 6),
  fees: z
    .string()
    .trim()
    .refine((value) => value === "" || decimalPattern(4).test(value), {
      message: "Fees must be a number with at most 4 decimal places",
    }),
  executedAt: z
    .string()
    .regex(DATETIME_LOCAL, "Enter the trade date and time")
    .refine((value) => !Number.isNaN(new Date(value).getTime()), {
      message: "Enter a valid date",
    })
    .refine((value) => new Date(value).getTime() <= Date.now(), {
      message: "The trade date cannot be in the future",
    }),
  notes: z.string().trim().max(500, "Notes must be at most 500 characters"),
});

export type CreateTransactionInput = z.input<typeof createTransactionSchema>;
export type CreateTransactionValues = z.output<typeof createTransactionSchema>;
