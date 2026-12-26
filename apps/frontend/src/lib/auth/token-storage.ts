import type { AuthTokens } from "@/types/auth";

/**
 * "1" while signed in. Not a secret: it only tells a page load whether a
 * session is worth restoring, and tells other tabs about a log out. The refresh
 * token itself is in an HttpOnly cookie (see lib/server/auth-proxy.ts).
 */
export const SESSION_KEY = "astraquant.session";

/** Older versions kept the refresh token here. */
const LEGACY_REFRESH_TOKEN_KEY = "astraquant.refreshToken";

/** Access token lives in memory only: it is gone on reload and restored via refresh. */
let accessToken: string | null = null;

function writeMarker(signedIn: boolean): void {
  if (typeof window === "undefined") return;

  try {
    if (signedIn) {
      window.localStorage.setItem(SESSION_KEY, "1");
    } else {
      window.localStorage.removeItem(SESSION_KEY);
    }
  } catch {
    // Storage blocked: hasSession() then always lets the server decide.
  }
}

export const tokenStorage = {
  getAccessToken: (): string | null => accessToken,

  hasSession(): boolean {
    if (typeof window === "undefined") return false;

    try {
      return window.localStorage.getItem(SESSION_KEY) !== null;
    } catch {
      return true;
    }
  },

  setTokens(tokens: AuthTokens): void {
    accessToken = tokens.accessToken;
    writeMarker(true);
  },

  /** Forget the in-memory access token only (another tab already cleared storage). */
  clearAccessToken(): void {
    accessToken = null;
  },

  clear(): void {
    accessToken = null;
    writeMarker(false);
  },

  /** Removes and returns a token an older version left behind, so it can be revoked. */
  takeLegacyToken(): string | null {
    try {
      const token = window.localStorage.getItem(LEGACY_REFRESH_TOKEN_KEY);

      window.localStorage.removeItem(LEGACY_REFRESH_TOKEN_KEY);

      return token;
    } catch {
      return null;
    }
  },
};
