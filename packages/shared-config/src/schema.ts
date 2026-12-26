import { z } from "zod";

const blankAsUnset = <T extends z.ZodType>(schema: T) =>
  z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    schema,
  );

export const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]),

  PORT: z.coerce.number().default(5000),

  MONGODB_URI: z.string().optional(),

  REDIS_URL: z.string().min(1),

  GEMINI_API_KEY: z.string().optional(),

  // Blank counts as unset, so `GEMINI_MODEL=` in .env falls back to the default.
  GEMINI_MODEL: blankAsUnset(z.string().trim().min(1).default("gemini-3.5-flash-lite")),

  // Used when GEMINI_MODEL is busy (503) or times out.
  GEMINI_FALLBACK_MODEL: blankAsUnset(z.string().trim().min(1).default("gemini-3.1-flash-lite")),

  // Document embeddings (768 dimensions, see the Qdrant collection).
  GEMINI_EMBEDDING_MODEL: blankAsUnset(z.string().trim().min(1).default("gemini-embedding-2")),

  RESEND_API_KEY: z.string().optional(),

  QDRANT_URL: z.string().url().optional(),

  QDRANT_API_KEY: z.string().optional(),

  FINNHUB_API_KEY: z.string().min(1),

  INNGEST_EVENT_KEY: z.string().optional(),

  INNGEST_SIGNING_KEY: z.string().optional(),

  JWT_ACCESS_SECRET: z.string().min(32),

  JWT_REFRESH_SECRET: z.string().min(32),
});

export type EnvSchema = z.infer<typeof envSchema>;