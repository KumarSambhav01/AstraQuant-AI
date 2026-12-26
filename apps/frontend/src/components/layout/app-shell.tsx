"use client";

import { useState } from "react";

import { BottomNav } from "@/components/layout/bottom-nav";
import { MobileNav } from "@/components/layout/mobile-nav";
import { Sidebar } from "@/components/layout/sidebar";
import { TopNavbar } from "@/components/layout/top-navbar";
import { GuidedTour } from "@/components/tour/guided-tour";

interface AppShellProps {
  children: React.ReactNode;
}

/**
 * Phone (< 768 px): top bar + bottom bar (Overview, Markets, Portfolio, Copilot, More).
 * Tablet (768–1023 px): icon-only sidebar. Laptop (≥ 1024 px): full sidebar.
 * The page scrolls the window; the sidebar and top bar stay put (sticky).
 */
export function AppShell({ children }: AppShellProps) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  return (
    <div className="flex min-h-dvh bg-background">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed((value) => !value)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopNavbar />

        {/* Room for the phone bottom bar (0 from 768 px). */}
        <main className="min-w-0 flex-1 pb-(--app-bottom)">{children}</main>
      </div>

      <BottomNav onMore={() => setMoreOpen(true)} moreOpen={moreOpen} />
      <MobileNav open={moreOpen} onOpenChange={setMoreOpen} />

      <GuidedTour />
    </div>
  );
}
