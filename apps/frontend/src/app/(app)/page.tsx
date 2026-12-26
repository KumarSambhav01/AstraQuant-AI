import { BarChart3 } from "lucide-react";

import { SectionBoundary } from "@/components/common/section-boundary";

import { HealthCard } from "@/components/dashboard/health-card";
import { LatestNews } from "@/components/dashboard/latest-news";
import { PortfolioStatCard } from "@/components/dashboard/portfolio-stat-card";
import { QuickActions } from "@/components/dashboard/quick-actions";
import { StatCard } from "@/components/dashboard/stat-card";
import { WatchlistPreview } from "@/components/dashboard/watchlist-preview";
import { WatchlistStatCard } from "@/components/dashboard/watchlist-stat-card";
import { WelcomeCard } from "@/components/dashboard/welcome-card";

export default function HomePage() {
  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-6 p-4 md:p-6">
      <WelcomeCard />

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <SectionBoundary label="Portfolio value">
          <PortfolioStatCard />
        </SectionBoundary>

        <SectionBoundary label="Watchlist">
          <WatchlistStatCard />
        </SectionBoundary>

        <StatCard
          title="Market Status"
          description="Indices and market movement"
          icon={BarChart3}
          comingSoon
        />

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
