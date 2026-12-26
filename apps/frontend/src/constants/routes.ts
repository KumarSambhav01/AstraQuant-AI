export const ROUTES = {
  home: "/",
  login: "/login",
  register: "/register",
  markets: "/markets",
  portfolio: "/portfolio",
  watchlist: "/watchlist",
  news: "/news",
  research: "/research",
  documents: "/documents",
  ai: "/ai",
  settings: "/settings",
} as const;

/** Pages only for signed-out users. Signed-in users are sent away from them. */
export const GUEST_ROUTES: readonly string[] = [ROUTES.login, ROUTES.register];

/**
 * Sidebar sections not built yet. They render the shared "Coming soon" page
 * through app/(app)/[section]/page.tsx. Remove an entry once its real page exists.
 */
export const COMING_SOON_SECTIONS = {
  markets: {
    title: "Markets",
    description: "Indices, top gainers and losers, and live market movement.",
  },
  portfolio: {
    title: "Portfolio",
    description: "Holdings, transactions, and realised and unrealised P/L.",
  },
  watchlist: {
    title: "Watchlist",
    description: "Track the companies you follow with live quotes.",
  },
  news: {
    title: "News",
    description: "Financial news for markets, companies and your holdings.",
  },
  research: {
    title: "Research",
    description: "A workspace for company and market research.",
  },
  documents: {
    title: "Documents",
    description: "Upload filings and reports, then ask questions about them.",
  },
  ai: {
    title: "AI Copilot",
    description: "An assistant grounded in your portfolio and market data.",
  },
  settings: {
    title: "Settings",
    description: "Profile, security and notification preferences.",
  },
} as const;

export type ComingSoonSection = keyof typeof COMING_SOON_SECTIONS;

/**
 * Returns `next` only if it is a same-site path that isn't a guest page,
 * so a crafted ?next= link can't redirect users off-site.
 */
export function getSafeRedirect(next: string | null | undefined): string {
  if (
    !next ||
    !next.startsWith("/") ||
    next.startsWith("//") ||
    next.startsWith("/\\") ||
    GUEST_ROUTES.some((route) => next === route || next.startsWith(`${route}?`))
  ) {
    return ROUTES.home;
  }

  return next;
}
