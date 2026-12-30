import { SectionBoundary } from "@/components/common/section-boundary";

import { CopilotCard } from "@/components/dashboard/copilot-card";
import { DashboardHeader, DashboardHero } from "@/components/dashboard/dashboard-hero";
import { GetStartedChecklist } from "@/components/dashboard/get-started-checklist";
import { PortfolioInsights } from "@/components/dashboard/insight-cards";
import { WhatsNewCard } from "@/components/dashboard/whats-new-card";
import { HealthCard } from "@/components/dashboard/health-card";
import { LatestNews } from "@/components/dashboard/latest-news";
import { MarketTicker } from "@/components/dashboard/market-ticker";
import { WatchlistPreview } from "@/components/dashboard/watchlist-preview";
import { IndexPerformanceCard } from "@/components/markets/index-performance-card";
import { TopMoversCard } from "@/components/markets/movers-card";

/**
 * Overview: greeting and actions, live ticker, headline figures, then a board:
 * portfolio pictures, index chart and news in the wide column; Copilot,
 * watchlist and movers beside it. Every figure is real; nothing is filled in.
 */
export default function HomePage() {
  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-4 p-3 sm:p-4 lg:p-6">
      <DashboardHeader />

      <SectionBoundary label="Price ticker">
        <MarketTicker />
      </SectionBoundary>

      <SectionBoundary label="Portfolio overview">
        <DashboardHero />
      </SectionBoundary>

      <SectionBoundary label="Get started">
        <WhatsNewCard />
        <GetStartedChecklist />
      </SectionBoundary>

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_22rem] 2xl:grid-cols-[minmax(0,1fr)_26rem]">
        <div className="grid min-w-0 gap-4">
          <SectionBoundary label="Portfolio charts">
            <PortfolioInsights />
          </SectionBoundary>
          <SectionBoundary label="Index performance">
            <IndexPerformanceCard />
          </SectionBoundary>
          <SectionBoundary label="Latest news">
            <LatestNews />
          </SectionBoundary>
        </div>

        <div className="grid min-w-0 items-start gap-4 md:grid-cols-2 xl:grid-cols-1">
          <SectionBoundary label="Ask the Copilot">
            <CopilotCard />
          </SectionBoundary>
          <SectionBoundary label="Watchlist preview">
            <WatchlistPreview />
          </SectionBoundary>
          <SectionBoundary label="Top movers">
            <TopMoversCard />
          </SectionBoundary>
          <SectionBoundary label="System health">
            <HealthCard />
          </SectionBoundary>
        </div>
      </div>
    </div>
  );
}
