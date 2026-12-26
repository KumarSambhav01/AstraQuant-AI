export type NewsCategory = "general" | "forex" | "crypto" | "merger";

/** One Finnhub article as cleaned by the backend. Never generated. */
export interface NewsArticle {
  id: string;
  headline: string;
  /** May be empty. */
  summary: string;
  source: string | null;
  url: string;
  image: string | null;
  publishedAt: string | null;
  symbol: string | null;
  category: NewsCategory | null;
}

export interface NewsPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface NewsFeed {
  items: NewsArticle[];
  pagination: NewsPagination;
  /** true when the provider failed and this is the last saved copy. */
  stale?: boolean;
}

export interface ForYouNewsFeed extends NewsFeed {
  /** Holdings and watchlist symbols used (max 10). */
  symbols: string[];
  /** Symbols whose news could not be loaded this time. */
  unavailableSymbols: string[];
}

export interface NewsPageParams {
  page?: number;
  limit?: number;
}
