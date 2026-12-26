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

/** Signed USD change, e.g. "+$1.20" / "-$0.85". */
export function formatSignedMoney(value: number): string {
  if (!Number.isFinite(value)) return "—";

  return `${value > 0 ? "+" : value < 0 ? "-" : ""}${usd.format(Math.abs(value))}`;
}

/** Signed percentage, e.g. "+1.23%". */
export function formatSignedPercent(value: number): string {
  if (!Number.isFinite(value)) return "—";

  return `${value > 0 ? "+" : value < 0 ? "-" : ""}${percent.format(Math.abs(value))}%`;
}
