"use client";

import { Suspense, useEffect, useState } from "react";
import { usePathname } from "next/navigation";

import { BottomNav } from "@/components/layout/bottom-nav";
import { MobileNav } from "@/components/layout/mobile-nav";
import { Sidebar } from "@/components/layout/sidebar";
import { TopNavbar } from "@/components/layout/top-navbar";
import { SaveCelebration } from "@/components/common/save-celebration";
import { GuidedTour } from "@/components/tour/guided-tour";
import { VoiceAssistant } from "@/components/voice/voice-assistant";
import { VoiceHelpReader } from "@/components/voice/voice-help-reader";
import { VoiceWelcome } from "@/components/voice/voice-welcome";
import { ROUTES } from "@/constants/routes";
import { cn } from "@/lib/utils";
import { stopAllListening } from "@/lib/voice/speech-api";
import { speechPlayer } from "@/lib/voice/speech-player";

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
  const pathname = usePathname();

  // A page change stops reading aloud and listening (no setState here).
  useEffect(() => {
    speechPlayer.stop();
    stopAllListening();
  }, [pathname]);

  return (
    <div className="flex min-h-dvh bg-background">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed((value) => !value)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopNavbar />

        {/* Room for the phone bottom bar (0 from 768 px). */}
        {/* Room for the phone bottom bar (0 from 768 px) and, where it shows, the floating mic. */}
        <main
          className={cn(
            "min-w-0 flex-1",
            pathname === ROUTES.copilot ? "pb-(--app-bottom)" : "pb-[calc(var(--app-bottom)+var(--mic-space))]",
          )}
        >
          {children}
        </main>
      </div>

      <BottomNav onMore={() => setMoreOpen(true)} moreOpen={moreOpen} />
      <MobileNav open={moreOpen} onOpenChange={setMoreOpen} />

      {/* Copilot has its own mic in the message box. The assistant stays mounted across pages (follow-ups). */}
      {pathname !== ROUTES.copilot && <VoiceAssistant />}

      <VoiceWelcome />
      <GuidedTour />
      <SaveCelebration />
      <Suspense fallback={null}>
        <VoiceHelpReader />
      </Suspense>
    </div>
  );
}
