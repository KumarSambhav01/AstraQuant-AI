import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';

import { CACHE_TTL } from '../../infrastructure/cache';
import { MarketDataService, type CachedResult } from '../market-data';
import {
  currencyForSymbol,
  isIndianIndex,
  isIndianSymbol,
} from '../market-data/market-symbols';

import {
  CompanyProfileResponse,
  CompanyReportResponse,
  IndianCompanyResponse,
  KeyMetricsResponse,
  NextEarningsResponse,
  SymbolSearchResponse,
  SymbolSearchResultResponse,
} from './dto/research-response.dto';
import {
  mergeSearchResults,
  normalizeMetrics,
  normalizePeers,
  normalizeProfile,
  normalizeRecommendations,
  normalizeSearchResults,
  normalizeUpcomingEarnings,
} from './research-normalizer';
import {
  INDIAN_RESEARCH_UNAVAILABLE,
  RESEARCH_LIMITS,
  ReportPart,
  researchCacheKey,
} from './research.constants';

const DAY_MS = 24 * 60 * 60 * 1000;

/** "Nothing known" without asking a provider (no NSE/BSE company data yet). */
const noData = <T>(): CachedResult<T | null> => ({
  data: null,
  stale: false,
  fetchedAt: new Date().toISOString(),
});

/** YYYY-MM-DD in UTC, as Finnhub expects. */
const isoDate = (date: Date): string => date.toISOString().slice(0, 10);

const errorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

/**
 * Symbol search and company reports from Finnhub. Every part is cached per
 * symbol (shared by all users) and loaded independently: a part that fails
 * is null and listed in `unavailable`, never an error for the whole report.
 */
@Injectable()
export class ResearchService {
  private readonly logger = new Logger(ResearchService.name);

  constructor(private readonly marketDataService: MarketDataService) {}

  /**
   * US (Finnhub) and NSE/BSE (Indian provider) listings, each cached 24 h
   * and loaded on its own: one market failing leaves the other's results.
   * Both failing throws the US error.
   */
  async search(query: string): Promise<SymbolSearchResponse> {
    const normalized = query.replace(/\s+/g, ' ').trim().toLowerCase();
    const md = this.marketDataService;
    const [us, india] = await Promise.allSettled([
      md.cached(researchCacheKey.search(normalized), CACHE_TTL.SYMBOL_SEARCH, async () =>
        normalizeSearchResults(await md.searchSymbols(normalized), normalized),
      ),
      md.cached(
        researchCacheKey.searchIndia(normalized),
        CACHE_TTL.SYMBOL_SEARCH,
        async (): Promise<SymbolSearchResultResponse[]> =>
          (await md.searchIndianSymbols(normalized)).map((hit) => ({
            ...hit,
            currency: currencyForSymbol(hit.symbol),
          })),
      ),
    ]);

    if (us.status === 'rejected' && india.status === 'rejected') {
      throw us.reason;
    }

    const unavailableMarkets: string[] = [];

    for (const [market, result] of [
      ['US', us],
      ['IN', india],
    ] as const) {
      if (result.status === 'rejected') {
        unavailableMarkets.push(market);
        this.logger.warn(
          `Symbol search (${market}) failed: ${errorMessage(result.reason)}`,
        );
      }
    }

    const ok = (r: typeof us) => (r.status === 'fulfilled' ? r.value : null);

    return {
      query: normalized,
      results: mergeSearchResults(
        ok(us)?.data ?? [],
        ok(india)?.data ?? [],
        normalized,
      ),
      stale: Boolean(ok(us)?.stale || ok(india)?.stale),
      unavailableMarkets,
    };
  }

  /** What is known about an NSE/BSE company, cached for a few hours with the usual stale fallback. */
  async getIndianCompany(rawSymbol: string): Promise<IndianCompanyResponse> {
    const symbol = rawSymbol.trim().toUpperCase();

    if (!isIndianSymbol(symbol) || isIndianIndex(symbol)) {
      throw new BadRequestException(
        'Use an NSE (.NS) or BSE (.BO) symbol, e.g. RELIANCE.NS',
      );
    }

    const md = this.marketDataService;
    const { data, stale, fetchedAt } = await md.cached(
      researchCacheKey.india(symbol),
      CACHE_TTL.INDIAN_COMPANY,
      () => md.getIndianCompany(symbol),
    );

    return { ...data, stale, fetchedAt };
  }

  /** Company profile from the shared cache (null for an unknown symbol, and for NSE/BSE). */
  getProfile(
    symbol: string,
  ): Promise<CachedResult<CompanyProfileResponse | null>> {
    const md = this.marketDataService;

    if (isIndianSymbol(symbol)) return Promise.resolve(noData());

    return md.cached(
      researchCacheKey.profile(symbol),
      CACHE_TTL.COMPANY_PROFILE,
      async () => normalizeProfile(await md.getCompanyProfile(symbol)),
    );
  }

  /** Key metrics (incl. beta) from the shared cache. */
  getMetrics(symbol: string): Promise<CachedResult<KeyMetricsResponse | null>> {
    const md = this.marketDataService;

    if (isIndianSymbol(symbol)) return Promise.resolve(noData());

    return md.cached(
      researchCacheKey.metrics(symbol),
      CACHE_TTL.COMPANY_METRICS,
      async () => normalizeMetrics(await md.getBasicFinancials(symbol)),
    );
  }

  /**
   * 404 only when the provider answered and knows nothing about the symbol.
   * If every part failed, the first provider error (429/502) is thrown.
   */
  async getReport(rawSymbol: string): Promise<CompanyReportResponse> {
    const symbol = rawSymbol.trim().toUpperCase();
    const md = this.marketDataService;

    // Company data comes from Finnhub, which covers US listings only.
    if (isIndianSymbol(symbol)) {
      throw new BadRequestException(INDIAN_RESEARCH_UNAVAILABLE);
    }

    const parts = await Promise.allSettled([
      this.getProfile(symbol),
      this.getMetrics(symbol),
      md.cached(
        researchCacheKey.recommendations(symbol),
        CACHE_TTL.COMPANY_RECOMMENDATIONS,
        async () =>
          normalizeRecommendations(await md.getRecommendationTrends(symbol)),
      ),
      md.cached(
        researchCacheKey.peers(symbol),
        CACHE_TTL.COMPANY_PEERS,
        async () => normalizePeers(await md.getPeers(symbol), symbol),
      ),
      md.cached(
        researchCacheKey.earnings(symbol),
        CACHE_TTL.EARNINGS_CALENDAR,
        async () => {
          const now = Date.now();

          return normalizeUpcomingEarnings(
            await md.getEarningsCalendar(
              isoDate(new Date(now)),
              isoDate(
                new Date(now + RESEARCH_LIMITS.NEXT_EARNINGS_DAYS * DAY_MS),
              ),
              symbol,
            ),
            symbol,
          );
        },
      ),
    ] as const);

    const names = [
      ReportPart.PROFILE,
      ReportPart.METRICS,
      ReportPart.RECOMMENDATIONS,
      ReportPart.PEERS,
      ReportPart.NEXT_EARNINGS,
    ];
    const unavailable: ReportPart[] = [];
    const loaded: CachedResult<unknown>[] = [];

    parts.forEach((part, index) => {
      if (part.status === 'fulfilled') {
        loaded.push(part.value);
      } else {
        unavailable.push(names[index]);
        this.logger.warn(
          `Report part ${names[index]} unavailable for ${symbol}: ${errorMessage(part.reason)}`,
        );
      }
    });

    if (unavailable.length === names.length) {
      throw (parts[0] as PromiseRejectedResult).reason;
    }

    const value = <T>(part: PromiseSettledResult<CachedResult<T>>): T | null =>
      part.status === 'fulfilled' ? part.value.data : null;

    const [profileP, metricsP, recsP, peersP, earningsP] = parts;
    const profile = value(profileP);
    const metrics = value(metricsP);
    const recommendations = value(recsP);
    const peers = value(peersP);
    const today = isoDate(new Date());
    const nextEarnings: NextEarningsResponse | null =
      value(earningsP)?.find((row) => row.date >= today) ?? null;

    // Answered, but nothing known about the symbol: a real "not found".
    const known =
      profile !== null ||
      metrics !== null ||
      (recommendations?.length ?? 0) > 0;

    if (!known && unavailable.length === 0) {
      throw new NotFoundException(`No company data found for ${symbol}`);
    }

    const fetchedTimes = loaded.map((p) => p.fetchedAt).sort();

    return {
      symbol,
      profile,
      metrics,
      recommendations,
      peers,
      nextEarnings,
      unavailable,
      stale: loaded.some((p) => p.stale),
      fetchedAt: fetchedTimes[0] ?? null,
    };
  }
}
