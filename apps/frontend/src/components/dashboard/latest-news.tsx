"use client";

import Link from "next/link";
import { ArrowRight, Newspaper } from "lucide-react";

import { EmptyState } from "@/components/common/empty-state";
import { QueryError } from "@/components/common/query-error";
import { NewsRow } from "@/components/news/news-card";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ROUTES } from "@/constants/routes";
import { useLatestNews } from "@/hooks/use-news";

const LATEST_SIZE = 5;

/** News about your holdings and watchlist; general market news only when there is none. */
export function LatestNews() {
  const news = useLatestNews(LATEST_SIZE);
  const forYou = news.data?.source === "for-you";

  return (
    <Card>
      <CardHeader>
        <CardTitle>{forYou ? "News for you" : "Latest news"}</CardTitle>
        {news.isSuccess && (
          <CardDescription>
            {forYou
              ? "About the stocks you hold and watch."
              : "No news about your stocks right now, so here are the top market headlines."}
          </CardDescription>
        )}
        <CardAction>
          <Link href={ROUTES.news} className={buttonVariants({ variant: "ghost", size: "sm" })}>
            View all
            <ArrowRight />
          </Link>
        </CardAction>
      </CardHeader>

      <CardContent className="px-0">
        {news.isPending ? (
          <ul className="divide-y" aria-busy>
            {Array.from({ length: LATEST_SIZE }, (_, index) => (
              <li key={index} className="flex gap-3 px-4 py-3">
                <Skeleton className="size-12 shrink-0" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-3 w-24" />
                </div>
              </li>
            ))}
          </ul>
        ) : news.isError ? (
          <div className="px-4">
            <QueryError error={news.error} onRetry={() => news.refetch()} retrying={news.isFetching} />
          </div>
        ) : news.data.items.length === 0 ? (
          <div className="px-4">
            <EmptyState compact icon={Newspaper} title="No news right now" description="Check back in a little while." />
          </div>
        ) : (
          <ul className="divide-y">
            {news.data.items.map((article) => (
              <NewsRow key={article.id} article={article} />
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
