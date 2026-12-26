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

  // Document embeddings (768 dimensions, see the vector index).
  GEMINI_EMBEDDING_MODEL: blankAsUnset(z.string().trim().min(1).default("gemini-embedding-2")),

  // Email (password reset, email check). One provider key plus MAIL_FROM turns
  // it on; without them those routes answer 503 and the rest of the app works.
  BREVO_API_KEY: blankAsUnset(z.string().trim().optional()),

  RESEND_API_KEY: blankAsUnset(z.string().trim().optional()),

  // "Name <address@example.com>" or a bare address the provider has verified.
  MAIL_FROM: blankAsUnset(z.string().trim().optional()),

  // Used in email links. Defaults to the first CORS_ORIGINS entry.
  FRONTEND_URL: blankAsUnset(z.string().trim().url().optional()),

  // Same value on the frontend host: lets the API trust the visitor IP the
  // frontend's /api/auth proxy forwards (rate limits stay per visitor).
  AUTH_PROXY_SECRET: blankAsUnset(z.string().trim().min(32).optional()),

  // Where document chunks and embeddings live: MongoDB Atlas Vector Search
  // (no extra service) or Qdrant (needs QDRANT_URL).
  VECTOR_PROVIDER: blankAsUnset(z.enum(["atlas", "qdrant"]).default("atlas")),

  QDRANT_URL: blankAsUnset(z.string().url().optional()),

  QDRANT_API_KEY: z.string().optional(),

  FINNHUB_API_KEY: z.string().min(1),

  INNGEST_EVENT_KEY: z.string().optional(),

  INNGEST_SIGNING_KEY: z.string().optional(),

  JWT_ACCESS_SECRET: z.string().min(32),

  JWT_REFRESH_SECRET: z.string().min(32),

  // Comma-separated frontend origins allowed by CORS, e.g.
  // "https://astraquant.vercel.app,http://localhost:3000". Required in production.
  CORS_ORIGINS: blankAsUnset(z.string().trim().optional()),
}).superRefine((value, ctx) => {
  if (value.VECTOR_PROVIDER === "qdrant" && !value.QDRANT_URL) {
    ctx.addIssue({ code: "custom", path: ["QDRANT_URL"], message: "is required when VECTOR_PROVIDER=qdrant" });
  }

  if (value.NODE_ENV !== "production") return;

  for (const key of ["MONGODB_URI", "CORS_ORIGINS"] as const) {
    if (!value[key]) {
      ctx.addIssue({ code: "custom", path: [key], message: "is required in production" });
    }
  }
});

export type EnvSchema = z.infer<typeof envSchema>;