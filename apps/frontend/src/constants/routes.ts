export const ROUTES = {
  home: "/",
  login: "/login",
  register: "/register",
  markets: "/markets",
  portfolio: "/portfolio",
  watchlist: "/watchlist",
  news: "/news",
  research: "/research",
  researchCompany: (symbol: string) => `/research/${encodeURIComponent(symbol.toUpperCase())}`,
  documents: "/documents",
  copilot: "/copilot",
  /** Copilot limited to one uploaded document. */
  copilotForDocument: (documentId: string) =>
    `/copilot?document=${encodeURIComponent(documentId)}`,
  settings: "/settings",
  notifications: "/notifications",
  /** /notifications opened on the Alerts tab. */
  alerts: "/notifications?tab=alerts",
  stock: (symbol: string) => `/stocks/${encodeURIComponent(symbol.toUpperCase())}`,
} as const;

/** Pages only for signed-out users. Signed-in users are sent away from them. */
export const GUEST_ROUTES: readonly string[] = [ROUTES.login, ROUTES.register];

/**
 * Sidebar sections not built yet. They render the shared "Coming soon" page
 * through app/(app)/[section]/page.tsx. Remove an entry once its real page exists.
 */
export const COMING_SOON_SECTIONS: Record<string, { title: string; description: string }> = {};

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
