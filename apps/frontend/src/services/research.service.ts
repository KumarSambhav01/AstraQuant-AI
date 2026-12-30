import { apiClient, unwrap } from "@/lib/api";
import type { ApiResponse } from "@/types/api";
import type { CompanyReport, IndianCompany, ResearchBrief, SymbolSearchResponse } from "@/types/research";

/** Gemini can take up to ~45 s server-side. */
const BRIEF_TIMEOUT_MS = 60_000;

export const researchService = {
  search: (q: string, signal?: AbortSignal): Promise<SymbolSearchResponse> =>
    unwrap(apiClient.get<ApiResponse<SymbolSearchResponse>>("/research/search", { params: { q }, signal })),

  /** The first look-up asks the provider twice, so it may take longer than a normal call. */
  indianCompany: (symbol: string): Promise<IndianCompany> =>
    unwrap(
      apiClient.get<ApiResponse<IndianCompany>>(`/research/india/${encodeURIComponent(symbol)}`, { timeout: 25_000 }),
    ),

  report: (symbol: string): Promise<CompanyReport> =>
    unwrap(apiClient.get<ApiResponse<CompanyReport>>(`/research/${encodeURIComponent(symbol)}`)),

  brief: (symbol: string): Promise<ResearchBrief> =>
    unwrap(
      apiClient.post<ApiResponse<ResearchBrief>>(
        `/research/${encodeURIComponent(symbol)}/brief`,
        undefined,
        { timeout: BRIEF_TIMEOUT_MS },
      ),
    ),
};
