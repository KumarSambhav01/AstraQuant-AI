import type { AuthTokens } from "@/types/auth";

export const REFRESH_TOKEN_KEY = "astraquant.refreshToken";

/** Access token lives in memory only: it is gone on reload and restored via refresh. */
let accessToken: string | null = null;

function readRefreshToken(): string | null {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    return window.localStorage.getItem(REFRESH_TOKEN_KEY);
  } catch {
    return null;
  }
}

function writeRefreshToken(value: string | null): void {
  if (typeof window === "undefined") {
    return;
  }

  try {
    if (value) {
      window.localStorage.setItem(REFRESH_TOKEN_KEY, value);
    } else {
      window.localStorage.removeItem(REFRESH_TOKEN_KEY);
    }
  } catch {
    // Storage unavailable (e.g. blocked): the session just won't survive a reload.
  }
}

export const tokenStorage = {
  getAccessToken: (): string | null => accessToken,

  getRefreshToken: readRefreshToken,

  setTokens(tokens: AuthTokens): void {
    accessToken = tokens.accessToken;
    writeRefreshToken(tokens.refreshToken);
  },

  /** Forget the in-memory access token only (another tab already cleared storage). */
  clearAccessToken(): void {
    accessToken = null;
  },

  clear(): void {
    accessToken = null;
    writeRefreshToken(null);
  },
};
