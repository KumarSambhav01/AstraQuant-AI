"use client";

import { useState, type ReactNode } from "react";
import { ExternalLink, Newspaper } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDateTime, formatRelativeTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { NewsArticle } from "@/types/news";

/** Article image, or a neutral tile when there is none or it fails to load. */
function NewsImage({ src, className }: { src: string | null; className?: string }) {
  const [failed, setFailed] = useState(false);

  return (
    <div className={cn("relative shrink-0 overflow-hidden rounded-lg bg-muted", className)}>
      {src && !failed ? (
        // Arbitrary publisher hosts: next/image would need every domain allow-listed.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="size-full object-cover"
        />
      ) : (
        <div className="flex size-full items-center justify-center" aria-hidden>
          <Newspaper className="size-5 text-muted-foreground" />
        </div>
      )}
    </div>
  );
}

/** Source · time line, with the exact time on hover. */
export function NewsMeta({ article, className }: { article: NewsArticle; className?: string }) {
  return (
    <p className={cn("flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground", className)}>
      {article.source && <span className="truncate font-medium">{article.source}</span>}
      {article.source && article.publishedAt && <span aria-hidden>·</span>}
      {article.publishedAt && (
        <time dateTime={article.publishedAt} title={formatDateTime(article.publishedAt)} className="shrink-0">
          {formatRelativeTime(article.publishedAt)}
        </time>
      )}
    </p>
  );
}

interface NewsCardProps {
  article: NewsArticle;
  /** Hide the symbol badge (e.g. on the stock page, where it is implied). */
  hideSymbol?: boolean;
}

/** A headline linking out to the publisher in a new tab. */
export function NewsCard({ article, hideSymbol }: NewsCardProps) {
  return (
    <article className="group relative flex flex-col gap-3 rounded-xl border bg-card p-3 text-card-foreground transition-colors hover:bg-muted/40 sm:flex-row sm:gap-4">
      <NewsImage src={article.image} className="aspect-video w-full sm:aspect-[4/3] sm:w-36" />

      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          {!hideSymbol && article.symbol && <Badge variant="secondary">{article.symbol}</Badge>}
          <NewsMeta article={article} />
        </div>

        <h3 className="line-clamp-2 font-medium leading-snug">
          <a
            href={article.url}
            target="_blank"
            rel="noopener noreferrer"
            className="outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-3 focus-visible:after:ring-ring/50"
          >
            {article.headline}
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
          <ExternalLink
            className="ml-1 inline size-3.5 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100"
            aria-hidden
          />
        </h3>

        {article.summary && (
          <p className="line-clamp-2 text-sm text-muted-foreground">{article.summary}</p>
        )}
      </div>
    </article>
  );
}

/** One-line headline row for compact lists (dashboard). */
export function NewsRow({ article }: { article: NewsArticle }) {
  return (
    <li className="relative flex gap-3 px-4 py-3 transition-colors hover:bg-muted/40">
      <NewsImage src={article.image} className="size-12" />
      <div className="min-w-0 flex-1 space-y-1">
        <a
          href={article.url}
          target="_blank"
          rel="noopener noreferrer"
          className="line-clamp-2 text-sm font-medium leading-snug outline-none after:absolute after:inset-0 focus-visible:after:ring-3 focus-visible:after:ring-inset focus-visible:after:ring-ring/50"
        >
          {article.headline}
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
        <div className="flex items-center gap-2">
          {article.symbol && (
            <Badge variant="outline" className="border-primary/40 text-primary">{article.symbol}</Badge>
          )}
          <NewsMeta article={article} />
        </div>
      </div>
    </li>
  );
}

export function NewsCardSkeletons({ count = 4 }: { count?: number }) {
  return (
    <div className="space-y-3" aria-busy aria-label="Loading news">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="flex flex-col gap-3 rounded-xl border p-3 sm:flex-row sm:gap-4">
          <Skeleton className="aspect-video w-full rounded-lg sm:aspect-[4/3] sm:w-36" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3 w-32" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function NewsEmpty({ title, message }: { title: string; message: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-4 py-10 text-center">
      <div className="flex size-12 items-center justify-center rounded-xl bg-muted">
        <Newspaper className="size-5 text-muted-foreground" aria-hidden />
      </div>
      <p className="mt-4 font-medium">{title}</p>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">{message}</p>
    </div>
  );
}
