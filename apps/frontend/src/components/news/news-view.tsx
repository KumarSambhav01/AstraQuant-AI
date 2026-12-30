"use client";

import { useState } from "react";

import { SectionBoundary } from "@/components/common/section-boundary";
import { NewsFeed } from "@/components/news/news-feed";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { NewsFeedKey } from "@/hooks/use-news";

const TABS: { value: NewsFeedKey; label: string }[] = [
  { value: "for-you", label: "For You" },
  { value: "general", label: "General" },
  { value: "forex", label: "Forex" },
  { value: "crypto", label: "Crypto" },
  { value: "merger", label: "Mergers" },
];

export function NewsView() {
  const [tab, setTab] = useState<NewsFeedKey>("for-you");

  return (
    <div className="mx-auto w-full max-w-6xl space-y-4 p-3 sm:p-4 lg:p-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">News</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Headlines from Finnhub. Articles open on the publisher&apos;s site.
        </p>
      </div>

      <Tabs value={tab} onValueChange={(value) => setTab(value as NewsFeedKey)} className="gap-4">
        <div className="-mx-4 overflow-x-auto overflow-y-hidden px-4 [scrollbar-width:thin] md:mx-0 md:px-0">
          <TabsList>
            {TABS.map((item) => (
              <TabsTrigger key={item.value} value={item.value} className="px-3">
                {item.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>

        {TABS.map((item) => (
          <TabsContent key={item.value} value={item.value}>
            {tab === item.value && (
              <SectionBoundary label="News feed">
                <NewsFeed feed={item.value} />
              </SectionBoundary>
            )}
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}
