let names: Intl.DisplayNames | null | undefined;

/** "INR" → "Indian Rupee"; the code itself when the browser has no name for it. */
export function currencyName(code: string): string {
  if (names === undefined) {
    try {
      names = new Intl.DisplayNames(["en"], { type: "currency" });
    } catch {
      names = null;
    }
  }

  try {
    return names?.of(code) ?? code;
  } catch {
    return code;
  }
}

/** "$", "₹", "€" … or the code when there is no short symbol. */
export function currencySymbol(code: string): string {
  try {
    const part = new Intl.NumberFormat(code === "INR" ? "en-IN" : "en-US", {
      style: "currency",
      currency: code,
      currencyDisplay: "narrowSymbol",
    })
      .formatToParts(0)
      .find((p) => p.type === "currency");

    return part?.value ?? code;
  } catch {
    return code;
  }
}

/** NSE (.NS) / BSE (.BO) listings and the two Indian indices. */
export function isIndianSymbol(symbol: string): boolean {
  const upper = symbol.toUpperCase();

  return upper.endsWith(".NS") || upper.endsWith(".BO") || upper === "^NSEI" || upper === "^BSESN";
}

/** The currency a listing trades in (matches the backend rule). */
export function currencyForSymbol(symbol: string): string {
  return isIndianSymbol(symbol) ? "INR" : "USD";
}

export const INDIAN_DATA_UNAVAILABLE = "Not available for Indian stocks yet";
