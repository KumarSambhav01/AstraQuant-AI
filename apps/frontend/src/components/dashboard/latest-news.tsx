"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { QueryError } from "@/components/common/query-error";
import { NewsRow } from "@/components/news/news-card";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ROUTES } from "@/constants/routes";
import { useLatestNews } from "@/hooks/use-news";

const LATEST_SIZE = 3;

/** The 3 latest market headlines. */
export function LatestNews() {
  const news = useLatestNews(LATEST_SIZE);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Latest news</CardTitle>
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
          <p className="px-4 py-6 text-center text-sm text-muted-foreground">No market news right now.</p>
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
