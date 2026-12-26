"use client";

import { useId, useMemo, useState } from "react";
import Link from "next/link";
import { Loader2, Search, X } from "lucide-react";

import { QueryError } from "@/components/common/query-error";
import { StaleNotice } from "@/components/markets/stale-notice";
import { NewsCard, NewsCardSkeletons, NewsEmpty } from "@/components/news/news-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ROUTES } from "@/constants/routes";
import { useNewsFeed, type NewsFeedKey } from "@/hooks/use-news";
import type { ForYouNewsFeed, NewsArticle } from "@/types/news";

function matches(article: NewsArticle, needle: string): boolean {
  return [article.headline, article.summary, article.source, article.symbol].some(
    (field) => field?.toLowerCase().includes(needle),
  );
}

/** One /news tab: filter over loaded articles, cards, and "Load more". */
export function NewsFeed({ feed }: { feed: NewsFeedKey }) {
  const query = useNewsFeed(feed);
  const [filter, setFilter] = useState("");
  const filterId = useId();

  const articles = useMemo(() => {
    const seen = new Set<string>();

    // Pages are slices of a list that can shift on refresh; drop any repeat across pages.
    return (query.data?.pages ?? [])
      .flatMap((page) => page.items)
      .filter((article) => !seen.has(article.id) && seen.add(article.id));
  }, [query.data]);

  const needle = filter.trim().toLowerCase();
  const visible = needle ? articles.filter((article) => matches(article, needle)) : articles;
  const forYou = feed === "for-you" ? (query.data?.pages[0] as ForYouNewsFeed | undefined) : undefined;

  if (query.isPending) {
    return <NewsCardSkeletons />;
  }

  // First load failed. A failed "Load more" or background refetch keeps the loaded articles.
  if (query.isLoadingError) {
    return (
      <QueryError error={query.error} onRetry={() => query.refetch()} retrying={query.isFetching} />
    );
  }

  if (forYou && forYou.symbols.length === 0) {
    return (
      <NewsEmpty
        title="Nothing to personalise yet"
        message={
          <>
            Add symbols to your{" "}
            <Link href={ROUTES.watchlist} className="font-medium text-foreground underline underline-offset-4">
              watchlist
            </Link>{" "}
            or record a{" "}
            <Link href={ROUTES.portfolio} className="font-medium text-foreground underline underline-offset-4">
              portfolio
            </Link>{" "}
            transaction to see their news here.
          </>
        }
      />
    );
  }

  if (articles.length === 0) {
    return (
      <NewsEmpty
        title="No news right now"
        message={
          forYou
            ? `No articles in the last 7 days for ${forYou.symbols.join(", ")}.`
            : "The provider returned no articles for this category. Check back later."
        }
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <label htmlFor={filterId} className="text-xs font-medium text-muted-foreground">
          Filter loaded articles
        </label>
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            id={filterId}
            type="search"
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
            placeholder="Headline, source or symbol"
            className="pr-8 pl-8"
            autoComplete="off"
          />
          {filter && (
            <button
              type="button"
              onClick={() => setFilter("")}
              className="absolute top-1/2 right-1.5 flex size-6 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
              aria-label="Clear filter"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>
        <p className="text-xs text-muted-foreground" aria-live="polite">
          {needle
            ? `${visible.length} of ${articles.length} loaded articles match. Only loaded articles are filtered.`
            : `${articles.length} articles loaded`}
          {forYou && ` · ${forYou.symbols.join(", ")}`}
        </p>
        {query.data?.pages.some((page) => page.stale) && (
          <StaleNotice>Showing the last saved news: the news provider is unavailable.</StaleNotice>
        )}
        {forYou && forYou.unavailableSymbols.length > 0 && (
          <p className="text-xs text-muted-foreground">
            News for {forYou.unavailableSymbols.join(", ")} couldn&apos;t be loaded right now.
          </p>
        )}
      </div>

      {visible.length === 0 ? (
        <NewsEmpty title="No matches" message="No loaded article matches this filter." />
      ) : (
        <ul className="space-y-3">
          {visible.map((article) => (
            <li key={article.id}>
              <NewsCard article={article} />
            </li>
          ))}
        </ul>
      )}

      {query.isFetchNextPageError && (
        <QueryError error={query.error} onRetry={() => query.fetchNextPage()} retrying={query.isFetchingNextPage} />
      )}

      {query.hasNextPage && !query.isFetchNextPageError && (
        <div className="flex justify-center">
          <Button variant="outline" onClick={() => query.fetchNextPage()} disabled={query.isFetchingNextPage}>
            {query.isFetchingNextPage && <Loader2 className="animate-spin" />}
            Load more
          </Button>
        </div>
      )}
    </div>
  );
}
