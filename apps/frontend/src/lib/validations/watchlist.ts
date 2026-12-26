import { z } from "zod";

/**
 * Mirrors backend AddWatchlistDto: 1–20 chars of letters, digits, ".", "&" or "-"
 * ("&" appears in Indian tickers such as M&M.NS).
 */
export const SYMBOL_PATTERN = /^[A-Za-z0-9.&-]+$/;

export const symbolSchema = z
  .string()
  .trim()
  .min(1, "Enter a stock symbol")
  .max(20, "Symbol must be at most 20 characters")
  .regex(SYMBOL_PATTERN, "Symbols use only letters, digits, \".\", \"&\" or \"-\"")
  .transform((value) => value.toUpperCase());

export const addSymbolSchema = z.object({ symbol: symbolSchema });

export type AddSymbolInput = z.input<typeof addSymbolSchema>;
export type AddSymbolValues = z.output<typeof addSymbolSchema>;
