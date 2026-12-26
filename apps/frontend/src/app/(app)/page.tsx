import { SectionBoundary } from "@/components/common/section-boundary";

import { DashboardHero } from "@/components/dashboard/dashboard-hero";
import { GetStartedChecklist } from "@/components/dashboard/get-started-checklist";
import { HealthCard } from "@/components/dashboard/health-card";
import { LatestNews } from "@/components/dashboard/latest-news";
import { MarketStatusStatCard } from "@/components/dashboard/market-status-stat-card";
import { MarketTicker } from "@/components/dashboard/market-ticker";
import { WatchlistPreview } from "@/components/dashboard/watchlist-preview";
import { WatchlistStatCard } from "@/components/dashboard/watchlist-stat-card";

/**
 * Overview: hero (value, P/L, allocation, actions), live ticker, then a bento
 * of varied card sizes: watchlist wide beside a column of small stats, news wide.
 */
export default function HomePage() {
  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-4 p-3 sm:p-4 lg:p-6">
      <SectionBoundary label="Portfolio overview">
        <DashboardHero />
      </SectionBoundary>

      <SectionBoundary label="Price ticker">
        <MarketTicker />
      </SectionBoundary>

      <SectionBoundary label="Get started">
        <GetStartedChecklist />
      </SectionBoundary>

      <div className="stagger grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <div className="min-w-0 md:col-span-2">
          <SectionBoundary label="Watchlist preview">
            <WatchlistPreview />
          </SectionBoundary>
        </div>

        <div className="grid min-w-0 gap-4 md:col-span-2 md:grid-cols-3 xl:col-span-1 xl:grid-cols-1">
          <SectionBoundary label="Market status">
            <MarketStatusStatCard />
          </SectionBoundary>
          <SectionBoundary label="Watchlist">
            <WatchlistStatCard />
          </SectionBoundary>
          <SectionBoundary label="System health">
            <HealthCard />
          </SectionBoundary>
        </div>

        <div className="min-w-0 md:col-span-2 xl:col-span-3">
          <SectionBoundary label="Latest news">
            <LatestNews />
          </SectionBoundary>
        </div>
      </div>
    </div>
  );
}
