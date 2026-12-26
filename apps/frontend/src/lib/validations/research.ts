import { z } from "zod";

/** Mirrors backend SymbolSearchQueryDto: 1–50 chars of letters, digits, spaces and . & ' - */
export const SEARCH_QUERY_PATTERN = /^[\p{L}\p{N} .&'-]+$/u;

export const SEARCH_QUERY_MAX_LENGTH = 50;

export const searchQuerySchema = z
  .string()
  .transform((value) => value.replace(/\s+/g, " ").trim())
  .pipe(
    z
      .string()
      .min(1, "Enter a company name or symbol")
      .max(SEARCH_QUERY_MAX_LENGTH, `Search must be at most ${SEARCH_QUERY_MAX_LENGTH} characters`)
      .regex(SEARCH_QUERY_PATTERN, "Search can contain letters, numbers, spaces and . & ' -"),
  );
