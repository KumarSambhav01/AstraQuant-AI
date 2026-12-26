import { Injectable, Logger } from '@nestjs/common';

import { CacheService, CACHE_TTL } from '../../infrastructure/cache';
import { MarketDataService } from '../market-data';
import { PortfolioService } from '../portfolio';
import { WatchlistService } from '../watchlists';

import { NewsPaginationQueryDto } from './dto/news-query.dto';
import {
  ForYouNewsResponse,
  NewsArticleResponse,
  NewsFeedResponse,
} from './dto/news-response.dto';
import {
  compareNewestFirst,
  dedupeArticles,
  normalizeFeed,
} from './news-normalizer';
import {
  NEWS_LIMITS,
  NEWS_PAGINATION,
  NewsCategory,
  newsCacheKey,
} from './news.constants';

const DAY_MS = 24 * 60 * 60 * 1000;

/** YYYY-MM-DD in UTC, as Finnhub expects. */
const isoDate = (date: Date): string => date.toISOString().slice(0, 10);

const errorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

/**
 * News from Finnhub, cleaned. Feeds are cached per category or symbol (never
 * per user), so the personalised feed is assembled from shared cache entries.
 */
@Injectable()
export class NewsService {
  private readonly logger = new Logger(NewsService.name);

  constructor(
    private readonly marketDataService: MarketDataService,
    private readonly cacheService: CacheService,
    private readonly watchlistService: WatchlistService,
    private readonly portfolioService: PortfolioService,
  ) {}

  async getMarketNews(
    category: NewsCategory,
    query: NewsPaginationQueryDto,
  ): Promise<NewsFeedResponse> {
    return paginate(await this.loadMarketFeed(category), query);
  }

  async getCompanyNews(
    symbol: string,
    query: NewsPaginationQueryDto,
  ): Promise<NewsFeedResponse> {
    return paginate(
      await this.loadCompanyFeed(symbol.trim().toUpperCase()),
      query,
    );
  }

  /**
   * Company news for the user's holdings and watchlist (max 10 symbols,
   * holdings first). A symbol whose news fails is reported, not fatal.
   */
  async getForYouNews(
    userId: string,
    query: NewsPaginationQueryDto,
  ): Promise<ForYouNewsResponse> {
    const symbols = await this.userSymbols(userId);

    const results = await Promise.allSettled(
      symbols.map((symbol) => this.loadCompanyFeed(symbol)),
    );

    const unavailableSymbols: string[] = [];
    const articles: NewsArticleResponse[] = [];

    results.forEach((result, index) => {
      if (result.status === 'fulfilled') {
        articles.push(...result.value);
      } else {
        unavailableSymbols.push(symbols[index]);
        this.logger.warn(
          `Company news unavailable for ${symbols[index]}: ${errorMessage(result.reason)}`,
        );
      }
    });

    // Every symbol failed: an error is more honest than an empty feed.
    if (symbols.length > 0 && unavailableSymbols.length === symbols.length) {
      throw (results[0] as PromiseRejectedResult).reason;
    }

    const feed = dedupeArticles(articles.sort(compareNewestFirst));

    return { ...paginate(feed, query), symbols, unavailableSymbols };
  }

  // --------------------------------------------------------------- helpers

  private async userSymbols(userId: string): Promise<string[]> {
    const [held, watched] = await Promise.all([
      this.portfolioService.getOpenSymbols(userId),
      this.watchlistService.findAll(userId),
    ]);

    const unique = new Set<string>();

    for (const symbol of [...held, ...watched.map((item) => item.symbol)]) {
      const normalized = symbol.trim().toUpperCase();

      if (normalized) unique.add(normalized);
    }

    return [...unique].slice(0, NEWS_LIMITS.FOR_YOU_MAX_SYMBOLS);
  }

  private loadMarketFeed(category: NewsCategory) {
    return this.cached(newsCacheKey.market(category), async () =>
      normalizeFeed(
        await this.marketDataService.getMarketNews(category),
        { category },
        NEWS_LIMITS.MAX_ITEMS_PER_FEED,
      ),
    );
  }

  private loadCompanyFeed(symbol: string) {
    return this.cached(newsCacheKey.company(symbol), async () => {
      const now = Date.now();
      const from = isoDate(
        new Date(now - NEWS_LIMITS.COMPANY_NEWS_DAYS * DAY_MS),
      );
      const to = isoDate(new Date(now));

      return normalizeFeed(
        await this.marketDataService.getCompanyNews(symbol, from, to),
        { symbol },
        NEWS_LIMITS.MAX_ITEMS_PER_FEED,
      );
    });
  }

  /** Read-through cache. Provider errors are not cached. */
  private async cached(
    key: string,
    load: () => Promise<NewsArticleResponse[]>,
  ): Promise<NewsArticleResponse[]> {
    const hit = await this.cacheService.get<NewsArticleResponse[]>(key);

    if (Array.isArray(hit)) {
      return hit;
    }

    const fresh = await load();

    await this.cacheService.set(key, fresh, CACHE_TTL.NEWS);

    return fresh;
  }
}

function paginate(
  feed: readonly NewsArticleResponse[],
  query: NewsPaginationQueryDto,
): NewsFeedResponse {
  const page = query.page ?? NEWS_PAGINATION.DEFAULT_PAGE;
  const limit = query.limit ?? NEWS_PAGINATION.DEFAULT_LIMIT;
  const total = feed.length;
  const totalPages = Math.ceil(total / limit);

  return {
    items: feed.slice((page - 1) * limit, page * limit),
    pagination: {
      page,
      limit,
      total,
      totalPages,
      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1,
    },
  };
}
