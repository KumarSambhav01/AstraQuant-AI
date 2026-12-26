import { SectionBoundary } from "@/components/common/section-boundary";

import { DashboardHero } from "@/components/dashboard/dashboard-hero";
import { GetStartedChecklist } from "@/components/dashboard/get-started-checklist";
import { WhatsNewCard } from "@/components/dashboard/whats-new-card";
import { HealthCard } from "@/components/dashboard/health-card";
import { LatestNews } from "@/components/dashboard/latest-news";
import { MarketStatusStatCard } from "@/components/dashboard/market-status-stat-card";
import { MarketTicker } from "@/components/dashboard/market-ticker";
import { WatchlistPreview } from "@/components/dashboard/watchlist-preview";

/**
 * Overview: hero (value, P/L, allocation, actions), live ticker, then two
 * columns: watchlist with "For You" news below it, beside the small status cards.
 * (The watchlist count lives in the watchlist preview, not a separate card.)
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
        <WhatsNewCard />
        <GetStartedChecklist />
      </SectionBoundary>

      <div className="stagger grid items-start gap-4 xl:grid-cols-3">
        {/* Main column: watchlist, then news fills the space below it. */}
        <div className="grid min-w-0 gap-4 xl:col-span-2">
          <SectionBoundary label="Watchlist preview">
            <WatchlistPreview />
          </SectionBoundary>
          <SectionBoundary label="Latest news">
            <LatestNews />
          </SectionBoundary>
        </div>

        {/* Side column: small status cards (side by side on tablets). */}
        <div className="grid min-w-0 gap-4 md:grid-cols-2 xl:grid-cols-1">
          <SectionBoundary label="Market status">
            <MarketStatusStatCard />
          </SectionBoundary>
          <SectionBoundary label="System health">
            <HealthCard />
          </SectionBoundary>
        </div>
      </div>
    </div>
  );
}
