import { z } from "zod";

import { symbolSchema } from "@/lib/validations/watchlist";

/** Mirrors backend CreateAlertDto: positive decimal string, at most 6 decimals. */
export const createAlertSchema = z.object({
  symbol: symbolSchema,
  direction: z.enum(["above", "below"]),
  targetPrice: z
    .string()
    .trim()
    .min(1, "Enter a target price")
    .regex(/^\d{1,15}(\.\d{1,6})?$/, "Target price must be a number with at most 6 decimal places")
    .refine((value) => /[1-9]/.test(value), { message: "Target price must be greater than 0" }),
});

export type CreateAlertInput = z.input<typeof createAlertSchema>;
export type CreateAlertValues = z.output<typeof createAlertSchema>;
