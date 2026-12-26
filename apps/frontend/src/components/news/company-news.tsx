"use client";

import { QueryError } from "@/components/common/query-error";
import { NewsCard, NewsCardSkeletons, NewsEmpty } from "@/components/news/news-card";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useCompanyNews } from "@/hooks/use-news";

const COMPANY_NEWS_LIMIT = 5;

/** Recent company news on /stocks/[symbol]. */
export function CompanyNews({ symbol }: { symbol: string }) {
  const news = useCompanyNews(symbol, COMPANY_NEWS_LIMIT);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Recent news</CardTitle>
        <CardDescription>Last 7 days, newest first.</CardDescription>
      </CardHeader>
      <CardContent>
        {news.isPending ? (
          <NewsCardSkeletons count={3} />
        ) : news.isError ? (
          <QueryError error={news.error} onRetry={() => news.refetch()} retrying={news.isFetching} />
        ) : news.data.items.length === 0 ? (
          <NewsEmpty title="No recent news" message={`No articles about ${symbol} in the last 7 days.`} />
        ) : (
          <ul className="space-y-3">
            {news.data.items.map((article) => (
              <li key={article.id}>
                <NewsCard article={article} hideSymbol />
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
