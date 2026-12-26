/** Display-only formatting: never do maths on the output. */

/** Units of each currency per 1 USD, as the API's decimal strings. */
export type UsdRates = Readonly<Record<string, string>>;

export interface MoneyOptions {
  /** Currency to show; defaults to the source currency (no conversion). */
  to?: string;
  /** Rates for converting `from` → `to`. Without a needed rate the amount stays in `from`. */
  rates?: UsdRates | null;
  /** "+$1.20" / "-$0.85". */
  signed?: boolean;
  /** Up to 6 decimals for amounts below 1 (penny prices); larger amounts keep the currency's standard. */
  precise?: boolean;
  /** "$5.02T", for market caps and revenue. */
  compact?: boolean;
  /** When converted, append the original amount: "$34.80 (₹2,900.00)". */
  withOriginal?: boolean;
  /** Short form for tight spaces: "₹4.10 L", "₹2.5 Cr", "$1.2M" (full amount shown elsewhere). */
  short?: boolean;
}

/**
 * The minus sign used in amounts and percentages: U+2212 is a real minus that
 * never lets a line break separate it from the number (a hyphen can).
 */
export const MINUS = "\u2212";
/** Narrow no-break space: "₹4.10 L" stays on one line. */
const NNBSP = "\u202F";

const INR_UNITS: [number, string][] = [
  [1e7, "Cr"],
  [1e5, "L"],
  [1e3, "K"],
];
const WESTERN_UNITS: [number, string][] = [
  [1e12, "T"],
  [1e9, "B"],
  [1e6, "M"],
  [1e3, "K"],
];
const symbolFormats = new Map<string, string>();

/** "₹", "$", "€" … (or the code when the currency has no symbol). */
function currencySymbol(currency: string): string {
  let symbol = symbolFormats.get(currency);

  if (symbol === undefined) {
    symbol =
      new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", { style: "currency", currency })
        .formatToParts(0)
        .find((part) => part.type === "currency")?.value ?? currency;
    symbolFormats.set(currency, symbol);
  }

  return symbol;
}

/** Short amount: lakh/crore for INR, K/M/B/T otherwise; 2 significant decimals at most. */
function shortAmount(value: number, currency: string): string {
  const abs = Math.abs(value);
  const units = currency === "INR" ? INR_UNITS : WESTERN_UNITS;
  const unit = units.find(([size]) => abs >= size);

  if (!unit) return moneyFormat(currency, false, false).format(abs);

  const scaled = abs / unit[0];
  const digits = scaled >= 100 ? 0 : scaled >= 10 ? 1 : 2;
  const number = scaled.toLocaleString(currency === "INR" ? "en-IN" : "en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: digits,
  });

  return `${currencySymbol(currency)}${number}${currency === "INR" ? NNBSP : ""}${unit[1]}`;
}

const moneyFormats = new Map<string, Intl.NumberFormat>();

/** en-IN for INR gives lakh/crore grouping (₹12,34,567.00); en-US otherwise. */
function moneyFormat(currency: string, precise: boolean, compact: boolean): Intl.NumberFormat {
  const key = `${currency}|${precise}|${compact}`;
  let format = moneyFormats.get(key);

  if (!format) {
    const locale = currency === "INR" ? "en-IN" : "en-US";
    const base = new Intl.NumberFormat(locale, { style: "currency", currency });
    const digits = base.resolvedOptions().minimumFractionDigits ?? 2;

    format = new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      ...(compact
        ? { notation: "compact", maximumFractionDigits: 2 }
        : {
            minimumFractionDigits: digits,
            maximumFractionDigits: precise ? Math.max(digits, 6) : digits,
          }),
    });
    moneyFormats.set(key, format);
  }

  return format;
}

/**
 * `value` in `from` expressed in `to`, or null when a rate is missing.
 * Display only: amounts are never added up in the browser.
 */
export function convertAmount(
  value: number,
  from: string,
  to: string,
  rates: UsdRates | null | undefined,
): number | null {
  if (from === to) return value;

  const rateFrom = from === "USD" ? 1 : Number(rates?.[from]);
  const rateTo = to === "USD" ? 1 : Number(rates?.[to]);

  if (!(rateFrom > 0) || !(rateTo > 0)) return null;

  return (value / rateFrom) * rateTo;
}

/**
 * The one money formatter: every displayed amount goes through it (usually
 * via useMoney()). Converts `from` → `to` with the exchange rates and
 * formats in the target currency, e.g. 1234.5 USD → "₹1,05,432.10".
 * Accepts the API's decimal strings too; "—" for missing values.
 */
export function formatMoney(
  input: number | string | null | undefined,
  from = "USD",
  options: MoneyOptions = {},
): string {
  const amount = typeof input === "string" ? Number(input) : input;

  if (typeof amount !== "number" || !Number.isFinite(amount)) return "—";

  const target = options.to ?? from;
  const converted = convertAmount(amount, from, target, options.rates);
  // No rate yet: show the true amount in its own currency rather than a wrong one.
  const [value, currency] = converted === null ? [amount, from] : [converted, target];
  // The currency's own decimals (2 for USD/INR); extra ones only for sub-unit prices like $0.004512.
  const precise = (options.precise ?? false) && Math.abs(value) < 1;
  const format = moneyFormat(currency, precise, options.compact ?? false);
  const sign = options.signed ? (value > 0 ? "+" : value < 0 ? MINUS : "") : value < 0 ? MINUS : "";
  const text = `${sign}${options.short ? shortAmount(value, currency) : format.format(Math.abs(value))}`;

  if (options.withOriginal && currency !== from) {
    return `${text} (${formatMoney(amount, from, { precise: options.precise, signed: options.signed })})`;
  }

  return text;
}

const percent = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Signed percentage, e.g. "+1.23%". Accepts the API's decimal strings too. */
export function formatSignedPercent(input: number | string): string {
  const value = typeof input === "string" ? Number(input) : input;

  if (!Number.isFinite(value)) return "—";

  return `${value > 0 ? "+" : value < 0 ? MINUS : ""}${percent.format(Math.abs(value))}%`;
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

const compact = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 2,
});

/**
 * A count given in millions (Finnhub shares, volume), compact, e.g.
 * 15204 → "15.2B". Money in millions goes through formatMoney({ compact }).
 */
export function formatMillions(value: number | null | undefined): string {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—";

  return compact.format(value * 1_000_000);
}

const indexPoints = new Map<string, Intl.NumberFormat>();

/** An index level in points (not money); Indian grouping for INR indices, e.g. SENSEX 1,23,456.00. */
export function formatIndexLevel(value: number | null | undefined, currency = "USD"): string {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—";

  const locale = currency === "INR" ? "en-IN" : "en-US";
  let format = indexPoints.get(locale);

  if (!format) {
    format = new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    indexPoints.set(locale, format);
  }

  return format.format(value);
}

/** A date-only value "2027-01-27" → "Jan 27, 2027" (no timezone shift). */
export function formatDateOnly(value: string | null | undefined): string {
  const match = value ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(value) : null;

  if (!match) return "—";

  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));

  return date.toLocaleDateString("en-US", { dateStyle: "medium", timeZone: "UTC" });
}
