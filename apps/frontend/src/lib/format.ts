/** All prices in the app are USD (Finnhub quotes). Display-only: never do maths on the output. */
const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const percent = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Formats a USD amount, e.g. 1234.5 → "$1,234.50". Accepts the API's decimal strings too. */
export function formatMoney(value: number | string): string {
  const amount = typeof value === "string" ? Number(value) : value;

  return Number.isFinite(amount) ? usd.format(amount) : "—";
}

const usdPrice = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 6,
});

/** A price target as entered (up to 6 decimals), e.g. "199.5" → "$199.50", "0.123456" → "$0.123456". */
export function formatPrice(value: number | string): string {
  const amount = typeof value === "string" ? Number(value) : value;

  return Number.isFinite(amount) ? usdPrice.format(amount) : "—";
}

/** Signed USD change, e.g. "+$1.20" / "-$0.85". Accepts the API's decimal strings too. */
export function formatSignedMoney(input: number | string): string {
  const value = typeof input === "string" ? Number(input) : input;

  if (!Number.isFinite(value)) return "—";

  return `${value > 0 ? "+" : value < 0 ? "-" : ""}${usd.format(Math.abs(value))}`;
}

/** Signed percentage, e.g. "+1.23%". Accepts the API's decimal strings too. */
export function formatSignedPercent(input: number | string): string {
  const value = typeof input === "string" ? Number(input) : input;

  if (!Number.isFinite(value)) return "—";

  return `${value > 0 ? "+" : value < 0 ? "-" : ""}${percent.format(Math.abs(value))}%`;
}

/** Unsigned percentage, e.g. "62.50%". */
export function formatPercent(value: number | string): string {
  const amount = typeof value === "string" ? Number(value) : value;

  return Number.isFinite(amount) ? `${percent.format(amount)}%` : "—";
}

/**
 * Share quantity from the API's decimal string, e.g. "1234.5" → "1,234.5".
 * Works on the string so fractional shares (up to 8 places) keep every digit.
 */
export function formatQuantity(value: string): string {
  const match = /^(-?)(\d+)(\.\d+)?$/.exec(value);

  if (!match) return value;

  const [, sign, whole, fraction = ""] = match;

  return `${sign}${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}${fraction}`;
}

/** Medium date and short time, e.g. "Dec 1, 2026, 2:30 PM". */
export function formatDateTime(value: string): string {
  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });
}

const relative = new Intl.RelativeTimeFormat("en-US", { numeric: "auto" });

const RELATIVE_STEPS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["minute", 60],
  ["hour", 60 * 60],
  ["day", 24 * 60 * 60],
];

/**
 * Short relative time for recent dates ("5 minutes ago", "yesterday"),
 * falling back to a medium date after a week, e.g. "Dec 1, 2026".
 */
export function formatRelativeTime(value: string, now: number = Date.now()): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  const seconds = Math.round((date.getTime() - now) / 1000);
  const elapsed = Math.abs(seconds);

  if (elapsed < 60) return "just now";
  if (elapsed >= 7 * 24 * 60 * 60) {
    return date.toLocaleDateString("en-US", { dateStyle: "medium" });
  }

  const [unit, size] =
    [...RELATIVE_STEPS].reverse().find(([, step]) => elapsed >= step) ?? RELATIVE_STEPS[0];

  return relative.format(Math.trunc(seconds / size), unit);
}

const decimal = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

/** Plain number with up to 2 decimals, or "—" when missing. */
export function formatNumber(value: number | null | undefined): string {
  return typeof value === "number" && Number.isFinite(value) ? decimal.format(value) : "—";
}

/** Like formatPercent, but "—" for null/undefined. */
export function formatOptionalPercent(value: number | null | undefined): string {
  return typeof value === "number" ? formatPercent(value) : "—";
}

/** Like formatMoney, but "—" for null/undefined. */
export function formatOptionalMoney(value: number | null | undefined): string {
  return typeof value === "number" ? formatMoney(value) : "—";
}

const compact = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 2,
});

/**
 * A value given in millions (Finnhub market cap, shares, volume), compact,
 * e.g. 5023339 → "5.02T". Prefix with a currency code when one is known.
 */
export function formatMillions(value: number | null | undefined, currency?: string | null): string {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—";

  const text = compact.format(value * 1_000_000);

  if (!currency) return text;

  return currency === "USD" ? `$${text}` : `${text} ${currency}`;
}

/** A date-only value "2027-01-27" → "Jan 27, 2027" (no timezone shift). */
export function formatDateOnly(value: string | null | undefined): string {
  const match = value ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(value) : null;

  if (!match) return "—";

  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));

  return date.toLocaleDateString("en-US", { dateStyle: "medium", timeZone: "UTC" });
}
