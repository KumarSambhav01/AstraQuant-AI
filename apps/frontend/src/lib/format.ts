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
