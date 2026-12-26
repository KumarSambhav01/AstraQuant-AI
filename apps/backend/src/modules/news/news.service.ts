import {
  BadRequestException,
  HttpException,
  Injectable,
  Logger,
} from '@nestjs/common';

import { CacheService, CACHE_TTL } from '../../infrastructure/cache';
import { MarketDataService } from '../market-data';
import { isIndianSymbol } from '../market-data/market-symbols';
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
  INDIAN_NEWS_UNAVAILABLE,
  NEWS_LIMITS,
  NEWS_PAGINATION,
  NewsCategory,
  newsCacheKey,
} from './news.constants';

const DAY_MS = 24 * 60 * 60 * 1000;

/** YYYY-MM-DD in UTC, as Finnhub expects. */
const isoDate = (date: Date): string => date.toISOString().slice(0, 10);

/** A loaded feed; `stale` = the provider failed and this is the last saved copy. */
interface LoadedFeed {
  articles: NewsArticleResponse[];
  stale: boolean;
}

/** Provider failures answered with the last saved feed: 429, 5xx, network. */
const isProviderFailure = (error: unknown): boolean =>
  !(error instanceof HttpException) ||
  error.getStatus() === 429 ||
  error.getStatus() >= 500;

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
    const { articles, stale } = await this.loadMarketFeed(category);

    return { ...paginate(articles, query), stale };
  }

  async getCompanyNews(
    symbol: string,
    query: NewsPaginationQueryDto,
  ): Promise<NewsFeedResponse> {
    const normalized = symbol.trim().toUpperCase();

    // The news provider covers US companies only.
    if (isIndianSymbol(normalized)) {
      throw new BadRequestException(INDIAN_NEWS_UNAVAILABLE);
    }

    const { articles, stale } = await this.loadCompanyFeed(normalized);

    return { ...paginate(articles, query), stale };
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
    let stale = false;

    results.forEach((result, index) => {
      if (result.status === 'fulfilled') {
        articles.push(...result.value.articles);
        stale ||= result.value.stale;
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

    return { ...paginate(feed, query), stale, symbols, unavailableSymbols };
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

      // No news source for NSE/BSE yet: those symbols are skipped.
      if (normalized && !isIndianSymbol(normalized)) unique.add(normalized);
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

  /**
   * Read-through cache. Provider errors are not cached; on a 429/5xx/network
   * failure the last saved copy (kept 7 days) is returned marked stale.
   */
  private async cached(
    key: string,
    load: () => Promise<NewsArticleResponse[]>,
  ): Promise<LoadedFeed> {
    const hit = await this.cacheService.get<NewsArticleResponse[]>(key);

    if (Array.isArray(hit)) {
      return { articles: hit, stale: false };
    }

    const lastKey = `${key}:last`;
    let fresh: NewsArticleResponse[];

    try {
      fresh = await load();
    } catch (error) {
      const last = isProviderFailure(error)
        ? await this.cacheService.get<NewsArticleResponse[]>(lastKey)
        : null;

      if (Array.isArray(last)) {
        this.logger.warn(`Serving stale "${key}": provider unavailable`);

        return { articles: last, stale: true };
      }

      throw error;
    }

    await Promise.all([
      this.cacheService.set(key, fresh, CACHE_TTL.NEWS),
      this.cacheService.set(lastKey, fresh, CACHE_TTL.STALE_RETENTION),
    ]);

    return { articles: fresh, stale: false };
  }
}

function paginate(
  feed: readonly NewsArticleResponse[],
  query: NewsPaginationQueryDto,
): Omit<NewsFeedResponse, 'stale'> {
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
