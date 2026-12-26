import { Injectable, Logger } from '@nestjs/common';

import { CACHE_TTL } from '../../infrastructure/cache';
import {
  MarketDataService,
  finiteOrNull,
  textOrNull,
  type FinnhubEarningsItem,
} from '../market-data';
import { currencyForSymbol } from '../market-data/market-symbols';
import { PortfolioService } from '../portfolio';
import { WatchlistService } from '../watchlists';

import {
  EarningsCalendarResponse,
  EarningsEventResponse,
  InstrumentQuoteResponse,
  MarketOverviewResponse,
  MarketStatusResponse,
} from './dto/markets-response.dto';
import {
  EarningsReason,
  INDIAN_INDICES,
  LARGE_CAP_UNIVERSE,
  MARKET_ETFS,
  MARKETS_LIMITS,
  MarketInstrument,
  marketsCacheKey,
} from './markets.constants';

const DAY_MS = 24 * 60 * 60 * 1000;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const EARNINGS_HOURS = new Set(['bmo', 'amc', 'dmh']);

/** YYYY-MM-DD in UTC, as Finnhub expects. */
const isoDate = (date: Date): string => date.toISOString().slice(0, 10);

const errorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

/**
 * Market snapshot from shared cache entries (never per user): exchange
 * status, four index ETFs, movers within a fixed large-cap list and an
 * earnings calendar. Provider failures fall back to last-known data.
 */
@Injectable()
export class MarketsService {
  private readonly logger = new Logger(MarketsService.name);

  constructor(
    private readonly marketDataService: MarketDataService,
    private readonly portfolioService: PortfolioService,
    private readonly watchlistService: WatchlistService,
  ) {}

  async getOverview(): Promise<MarketOverviewResponse> {
    const [status, etfs, indices, stocks] = await Promise.all([
      this.loadStatus(),
      Promise.all(MARKET_ETFS.map((etf) => this.loadQuote(etf, etf.tracks))),
      Promise.all(INDIAN_INDICES.map((index) => this.loadQuote(index))),
      Promise.all(LARGE_CAP_UNIVERSE.map((stock) => this.loadQuote(stock))),
    ]);

    const priced = stocks.filter(
      (s): s is InstrumentQuoteResponse & { changePercent: number } =>
        s.changePercent !== null,
    );
    const gainers = priced
      .filter((s) => s.changePercent > 0)
      .sort((a, b) => b.changePercent - a.changePercent)
      .slice(0, MARKETS_LIMITS.MOVERS_COUNT);
    const losers = priced
      .filter((s) => s.changePercent < 0)
      .sort((a, b) => a.changePercent - b.changePercent)
      .slice(0, MARKETS_LIMITS.MOVERS_COUNT);

    return {
      status,
      etfs,
      indices,
      movers: {
        universeLabel: `Among ${LARGE_CAP_UNIVERSE.length} large US companies`,
        universe: LARGE_CAP_UNIVERSE.map((s) => s.symbol),
        gainers,
        losers,
        unavailableSymbols: stocks
          .filter((s) => s.price === null)
          .map((s) => s.symbol),
      },
      stale:
        (status?.stale ?? false) ||
        [...etfs, ...indices, ...stocks].some((q) => q.stale),
    };
  }

  /**
   * Earnings in the next 14 days for the large-cap list plus the user's
   * holdings and watchlist. One shared calendar call covers every company.
   */
  async getEarnings(userId: string): Promise<EarningsCalendarResponse> {
    const now = Date.now();
    const from = isoDate(new Date(now));
    const to = isoDate(
      new Date(now + (MARKETS_LIMITS.EARNINGS_DAYS - 1) * DAY_MS),
    );

    const reasons = await this.trackedSymbols(userId);
    const calendar = await this.marketDataService.cached(
      marketsCacheKey.earnings(from, to),
      CACHE_TTL.EARNINGS_CALENDAR,
      async () =>
        normalizeEarnings(
          await this.marketDataService.getEarningsCalendar(from, to),
        ),
    );

    const names = new Map(LARGE_CAP_UNIVERSE.map((s) => [s.symbol, s.name]));
    const items: EarningsEventResponse[] = calendar.data
      .filter((e) => reasons.has(e.symbol) && e.date >= from && e.date <= to)
      .map((e) => ({
        ...e,
        name: names.get(e.symbol) ?? null,
        reasons: [...(reasons.get(e.symbol) ?? [])],
      }))
      .sort(
        (a, b) =>
          a.date.localeCompare(b.date) || a.symbol.localeCompare(b.symbol),
      );

    return {
      from,
      to,
      items,
      symbolsTracked: reasons.size,
      stale: calendar.stale,
      fetchedAt: calendar.fetchedAt,
    };
  }

  // --------------------------------------------------------------- helpers

  private async trackedSymbols(
    userId: string,
  ): Promise<Map<string, Set<EarningsReason>>> {
    const [held, watched] = await Promise.all([
      this.portfolioService.getOpenSymbols(userId),
      this.watchlistService.findAll(userId),
    ]);
    const reasons = new Map<string, Set<EarningsReason>>();
    const add = (symbol: string, reason: EarningsReason) => {
      const key = symbol.trim().toUpperCase();

      if (!key) return;

      const set = reasons.get(key) ?? new Set<EarningsReason>();

      set.add(reason);
      reasons.set(key, set);
    };

    LARGE_CAP_UNIVERSE.forEach((s) => add(s.symbol, EarningsReason.LARGE_CAP));
    held.forEach((symbol) => add(symbol, EarningsReason.HOLDING));
    watched.forEach((item) => add(item.symbol, EarningsReason.WATCHLIST));

    return reasons;
  }

  private async loadStatus(): Promise<MarketStatusResponse | null> {
    try {
      const result = await this.marketDataService.cached(
        marketsCacheKey.status('US'),
        CACHE_TTL.MARKET_STATUS,
        () => this.marketDataService.getMarketStatus('US'),
      );
      const raw = result.data;

      if (typeof raw.isOpen !== 'boolean') return null;

      const t = finiteOrNull(raw.t);

      return {
        exchange: textOrNull(raw.exchange) ?? 'US',
        isOpen: raw.isOpen,
        session: textOrNull(raw.session),
        holiday: textOrNull(raw.holiday),
        timezone: textOrNull(raw.timezone),
        asOf: t !== null && t > 0 ? new Date(t * 1000).toISOString() : null,
        stale: result.stale,
      };
    } catch (error) {
      this.logger.warn(`Market status unavailable: ${errorMessage(error)}`);

      return null;
    }
  }

  /** A quote never fails the overview: missing data comes back as nulls. */
  private async loadQuote(
    instrument: MarketInstrument,
    tracks: string | null = null,
  ): Promise<InstrumentQuoteResponse> {
    const base = { symbol: instrument.symbol, name: instrument.name, tracks };

    try {
      const { data, stale } = await this.marketDataService.getQuoteWithFallback(
        instrument.symbol,
      );

      return {
        ...base,
        price: finiteOrNull(data.price),
        change: finiteOrNull(data.change),
        changePercent: finiteOrNull(data.changePercent),
        currency: data.currency,
        asOf:
          data.timestamp > 0
            ? new Date(data.timestamp * 1000).toISOString()
            : null,
        stale,
      };
    } catch (error) {
      this.logger.warn(
        `Quote unavailable for ${instrument.symbol}: ${errorMessage(error)}`,
      );

      return {
        ...base,
        price: null,
        change: null,
        changePercent: null,
        currency: currencyForSymbol(instrument.symbol),
        asOf: null,
        stale: false,
      };
    }
  }
}

type NormalizedEarnings = Omit<EarningsEventResponse, 'name' | 'reasons'>;

/** Drops rows without a symbol or date; unknown numbers become null. */
export function normalizeEarnings(
  items: readonly FinnhubEarningsItem[],
): NormalizedEarnings[] {
  const result: NormalizedEarnings[] = [];

  for (const item of items) {
    const symbol = textOrNull(item.symbol)?.toUpperCase();
    const date = textOrNull(item.date);

    if (!symbol || !date || !DATE_PATTERN.test(date)) continue;

    const hour = textOrNull(item.hour)?.toLowerCase() ?? null;

    result.push({
      symbol,
      date,
      hour: hour && EARNINGS_HOURS.has(hour) ? hour : null,
      quarter: finiteOrNull(item.quarter),
      year: finiteOrNull(item.year),
      epsEstimate: finiteOrNull(item.epsEstimate),
      revenueEstimate: finiteOrNull(item.revenueEstimate),
    });
  }

  return result;
}
