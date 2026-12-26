import { SectionBoundary } from "@/components/common/section-boundary";

import { GetStartedChecklist } from "@/components/dashboard/get-started-checklist";
import { HealthCard } from "@/components/dashboard/health-card";
import { LatestNews } from "@/components/dashboard/latest-news";
import { MarketStatusStatCard } from "@/components/dashboard/market-status-stat-card";
import { PortfolioStatCard } from "@/components/dashboard/portfolio-stat-card";
import { QuickActions } from "@/components/dashboard/quick-actions";
import { WatchlistPreview } from "@/components/dashboard/watchlist-preview";
import { WatchlistStatCard } from "@/components/dashboard/watchlist-stat-card";
import { WelcomeCard } from "@/components/dashboard/welcome-card";

export default function HomePage() {
  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-6 p-4 md:p-6">
      <WelcomeCard />

      <SectionBoundary label="Get started">
        <GetStartedChecklist />
      </SectionBoundary>

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <SectionBoundary label="Portfolio value">
          <PortfolioStatCard />
        </SectionBoundary>

        <SectionBoundary label="Watchlist">
          <WatchlistStatCard />
        </SectionBoundary>

        <SectionBoundary label="Market status">
          <MarketStatusStatCard />
        </SectionBoundary>

        <SectionBoundary label="System health">
          <HealthCard />
        </SectionBoundary>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <SectionBoundary label="Watchlist preview">
          <WatchlistPreview />
        </SectionBoundary>
        <SectionBoundary label="Latest news">
          <LatestNews />
        </SectionBoundary>
      </section>

      <QuickActions />
    </div>
  );
}
