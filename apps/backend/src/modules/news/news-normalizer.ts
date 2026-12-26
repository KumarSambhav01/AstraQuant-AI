import type { FinnhubNewsItem } from '../market-data';

import type { NewsArticleResponse } from './dto/news-response.dto';
import type { NewsCategory } from './news.constants';

type Origin =
  | { symbol: string; category?: undefined }
  | { category: NewsCategory; symbol?: undefined };

const text = (value: unknown): string =>
  typeof value === 'string' ? value.trim() : '';

/** The URL if it is absolute http(s), else null. */
export function httpUrl(value: unknown): string | null {
  const raw = text(value);

  if (!raw) {
    return null;
  }

  try {
    const url = new URL(raw);

    return url.protocol === 'http:' || url.protocol === 'https:'
      ? url.toString()
      : null;
  } catch {
    return null;
  }
}

/**
 * Cleans one Finnhub item. Returns null for items without a headline or a
 * valid http(s) url, which are dropped.
 */
export function normalizeArticle(
  item: FinnhubNewsItem,
  origin: Origin,
): NewsArticleResponse | null {
  const headline = text(item.headline);
  const url = httpUrl(item.url);

  if (!headline || !url) {
    return null;
  }

  const seconds = item.datetime;
  const publishedAt =
    typeof seconds === 'number' && Number.isFinite(seconds) && seconds > 0
      ? new Date(seconds * 1000).toISOString()
      : null;

  const id =
    typeof item.id === 'number' || typeof item.id === 'string'
      ? String(item.id).trim()
      : '';

  return {
    id: id || url,
    headline,
    summary: text(item.summary),
    source: text(item.source) || null,
    url,
    image: httpUrl(item.image),
    publishedAt,
    symbol: origin.symbol ?? null,
    category: origin.category ?? null,
  };
}

/** Newest first; undated items last. */
export function compareNewestFirst(
  a: NewsArticleResponse,
  b: NewsArticleResponse,
): number {
  if (a.publishedAt === b.publishedAt) return 0;
  if (a.publishedAt === null) return 1;
  if (b.publishedAt === null) return -1;

  return a.publishedAt < b.publishedAt ? 1 : -1;
}

/** Drops repeats by id or url, keeping the first occurrence. */
export function dedupeArticles(
  articles: readonly NewsArticleResponse[],
): NewsArticleResponse[] {
  const seenIds = new Set<string>();
  const seenUrls = new Set<string>();

  return articles.filter((article) => {
    if (seenIds.has(article.id) || seenUrls.has(article.url)) {
      return false;
    }

    seenIds.add(article.id);
    seenUrls.add(article.url);

    return true;
  });
}

/** Cleans, dedupes, sorts newest first and caps a raw feed. */
export function normalizeFeed(
  items: readonly FinnhubNewsItem[],
  origin: Origin,
  max: number,
): NewsArticleResponse[] {
  const cleaned = items
    .map((item) => normalizeArticle(item, origin))
    .filter((article): article is NewsArticleResponse => article !== null)
    .sort(compareNewestFirst);

  return dedupeArticles(cleaned).slice(0, max);
}
