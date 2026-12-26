import { researchService } from "@/services/research.service";
import { useAuthStore } from "@/store/auth.store";
import type { VoiceLanguage } from "@/store/voice.store";
import type { SymbolSearchResult } from "@/types/research";

export const DEFAULT_ASSISTANT_NAME = "Astra";

/** Mirrors the backend rule: 2–20 letters in any script, no spaces, digits or symbols. */
export const ASSISTANT_NAME_PATTERN = /^[\p{L}\p{M}]{2,20}$/u;

/** The user's name for the assistant (plain data, shown and spoken, never sent as an instruction). */
export function useAssistantName(): string {
  return useAuthStore((s) => s.user?.assistantName) || DEFAULT_ASSISTANT_NAME;
}

/** Picks the Hindi or English sentence for the voice language. */
export const say = (language: VoiceLanguage, en: string, hi: string): string => (language === "hi-IN" ? hi : en);

/**
 * Spoken company name or ticker → one search result. An exact ticker match
 * wins; otherwise the first result. `null` when nothing matches.
 */
export async function resolveCompany(query: string, signal?: AbortSignal): Promise<SymbolSearchResult | null> {
  const cleaned = query.trim().replace(/\s+/g, " ");
  if (!cleaned) return null;

  // "A A P L" spelled letter by letter → "AAPL".
  const spelled = /^(?:[a-z]\s){1,9}[a-z]$/i.test(cleaned) ? cleaned.replace(/\s/g, "") : cleaned;
  const { results } = await researchService.search(spelled, signal);
  const upper = spelled.toUpperCase();

  return (
    results.find((r) => r.symbol === upper || r.symbol.split(".")[0] === upper) ?? results[0] ?? null
  );
}

/** "AAPL" → "A A P L" when read aloud reads better letter by letter (short tickers). */
export const spellTicker = (symbol: string): string =>
  symbol.replace(/\.(NS|BO)$/, "").length <= 4 ? symbol.replace(/\.(NS|BO)$/, "").split("").join(" ") : symbol;
