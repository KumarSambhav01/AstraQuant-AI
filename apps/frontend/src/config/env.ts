/**
 * Browser-safe settings. Only NEXT_PUBLIC_* values are inlined at build time;
 * never put a secret here. Production builds must set NEXT_PUBLIC_API_URL
 * (e.g. https://your-backend.onrender.com/api). The local default exists only
 * in development builds and is removed from production bundles.
 */
const configuredApiUrl = process.env.NEXT_PUBLIC_API_URL?.trim().replace(/\/+$/, "");

function resolveApiUrl(): string {
  if (configuredApiUrl) return configuredApiUrl;

  if (process.env.NODE_ENV === "development") return "http://localhost:5000/api";

  throw new Error("NEXT_PUBLIC_API_URL is not set. Set it to the backend URL ending in /api.");
}

export const env = {
  apiUrl: resolveApiUrl(),
} as const;
