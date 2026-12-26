/**
 * The seven tour stops. Each points at real controls marked with
 * `data-tour="…"`; the first visible target wins, so on small screens
 * (sidebar hidden) a step falls back to the menu button.
 */
export interface TourStep {
  id: string;
  title: string;
  /** One short sentence. */
  body: string;
  targets: string[];
}

export const TOUR_STEPS: TourStep[] = [
  {
    id: "search",
    title: "Search",
    body: "Find any US, NSE or BSE company by name or ticker.",
    targets: ["search"],
  },
  {
    id: "watchlist",
    title: "Watchlist",
    body: "Follow the stocks you care about and see their live prices.",
    targets: ["nav-watchlist", "menu"],
  },
  {
    id: "portfolio",
    title: "Portfolio",
    body: "Record your trades to track value, profit and loss, and risk.",
    targets: ["nav-portfolio", "menu"],
  },
  {
    id: "currency",
    title: "Currency",
    body: "Choose the currency every amount is shown in.",
    targets: ["currency"],
  },
  {
    id: "copilot",
    title: "AI Copilot",
    body: "Ask questions about markets, your portfolio and your documents.",
    targets: ["nav-copilot", "menu"],
  },
  {
    id: "documents",
    title: "Documents",
    body: "Upload PDFs such as annual reports and ask the Copilot about them.",
    targets: ["nav-documents", "menu"],
  },
  {
    id: "voice",
    title: "Voice",
    body: "Tap the mic to talk to your assistant: “Open portfolio”, “Explain this page” or any question, in English or Hindi. Name it in Settings → Voice.",
    // Hidden in browsers without speech recognition: the card then shows on its own.
    targets: ["voice"],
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
