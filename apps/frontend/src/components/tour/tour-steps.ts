import type { LucideIcon } from "lucide-react";
import { Bell, BriefcaseBusiness, Coins, FileSearch, Mic, Search, Settings2, Sparkles } from "lucide-react";

/**
 * The eight tour stops (at most 8). Each points at real controls marked with
 * `data-tour="…"`; the first visible target wins, so on small screens
 * (sidebar hidden) a step falls back to the menu button. Hindi texts live in
 * lib/voice/hindi.ts (TOUR_HINDI), keyed by id.
 */
export interface TourStep {
  id: string;
  title: string;
  /** One or two short sentences. */
  body: string;
  targets: string[];
  /** Shown in the step's small illustration. */
  icon: LucideIcon;
}

export const TOUR_STEPS: TourStep[] = [
  {
    id: "search",
    title: "Search",
    body: "Find US stocks and Indian NSE (.NS) or BSE (.BO) stocks by name or ticker, then add them to your watchlist.",
    targets: ["search"],
    icon: Search,
  },
  {
    id: "portfolio",
    title: "Portfolio and risk",
    body: "Record your trades to see value, profit and loss. The Risk tab shows your largest holding, concentration and a market-fall estimate.",
    targets: ["nav-portfolio", "menu"],
    icon: BriefcaseBusiness,
  },
  {
    id: "currency",
    title: "Currency",
    body: "Show every amount in rupees, dollars or another currency, converted at today's rate.",
    targets: ["currency"],
    icon: Coins,
  },
  {
    id: "research",
    title: "Research",
    body: "Look up a US company's numbers, analyst ratings and peers, and get a short AI brief in plain words.",
    targets: ["nav-research", "menu"],
    icon: FileSearch,
  },
  {
    id: "alerts",
    title: "Price alerts",
    body: "Get one notification when a stock goes above or below your price. Set one from any stock page.",
    targets: ["nav-alerts", "menu"],
    icon: Bell,
  },
  {
    id: "copilot",
    title: "AI Copilot",
    body: "Ask about markets, your portfolio and risk, or upload a PDF in Documents and ask about it.",
    targets: ["nav-copilot", "menu"],
    icon: Sparkles,
  },
  {
    id: "voice",
    title: "Voice",
    body: "Tap the orb and speak English or Hindi: “Open portfolio”, “Explain this page”, or “I bought 10 Apple at 180” to fill a form. You always tap Save.",
    // Hidden in browsers without speech recognition: the card then shows on its own.
    targets: ["voice"],
    icon: Mic,
  },
  {
    id: "voice-settings",
    title: "Name and hands-free",
    body: "In Settings → Voice, name your assistant, pick Auto, English or Hindi, and turn on “Answer when I say its name” if you like.",
    targets: ["nav-settings", "menu"],
    icon: Settings2,
  },
];

/** First target that is actually on screen (not display:none or zero-sized). */
export function findTourTarget(targets: string[]): HTMLElement | null {
  for (const target of targets) {
    const elements = document.querySelectorAll<HTMLElement>(`[data-tour="${target}"]`);

    for (const element of elements) {
      const rect = element.getBoundingClientRect();

      if (rect.width > 0 && rect.height > 0) return element;
    }
  }

  return null;
}
