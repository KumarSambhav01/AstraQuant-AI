import axios, {
  AxiosError,
  type AxiosInstance,
  type InternalAxiosRequestConfig,
} from "axios";

import { env } from "@/config/env";
import { tokenStorage } from "@/lib/auth/token-storage";
import { useConnectionStore } from "@/store/connection.store";
import type { ApiErrorResponse, ApiResponse } from "@/types/api";
import type { AuthTokens } from "@/types/auth";

const createClient = (): AxiosInstance =>
  axios.create({
    baseURL: env.apiUrl,
    headers: {
      "Content-Type": "application/json",
    },
    timeout: 10_000,
  });

export const apiClient = createClient();

/** No interceptors: used only for /api/auth/refresh so a failing refresh can't loop. */
const refreshClient = createClient();

/**
 * Calls that touch the refresh cookie go to this site's own /api/auth routes,
 * which wait for a sleeping backend, so they need a longer timeout.
 */
export const AUTH_PROXY = { baseURL: "", timeout: 60_000 } as const;

/** Auth endpoints whose 401 means "bad credentials/token", not "access token expired". */
const NO_REFRESH_PATHS = ["/api/auth/login", "/api/auth/register", "/api/auth/logout"];

type RetriableRequestConfig = InternalAxiosRequestConfig & {
  _retried?: boolean;
};

let sessionExpiredHandler: (() => void) | null = null;

/** The auth store registers this to log out and redirect when refresh fails. */
export function setSessionExpiredHandler(handler: (() => void) | null): void {
  sessionExpiredHandler = handler;
}

/**
 * No HTTP answer at all: server down, network lost or timed out. A cancelled
 * request (navigation away) is not a network error.
 */
export function isNetworkError(error: unknown): boolean {
  return (
    axios.isAxiosError(error) &&
    !error.response &&
    error.code !== AxiosError.ERR_CANCELED
  );
}

/** Answers whether the backend responds at all (any HTTP status counts). */
export async function pingServer(): Promise<boolean> {
  try {
    await refreshClient.get("/health", { timeout: 5_000 });

    return true;
  } catch (error) {
    return axios.isAxiosError(error) && error.response !== undefined;
  }
}

/** 4xx from the refresh route means the refresh token itself is no longer valid. */
export function isRejectedTokenError(error: unknown): boolean {
  const status = axios.isAxiosError(error) ? error.response?.status : undefined;

  // 408/429 are "try later" and 409 is "another tab just refreshed", not a
  // verdict on the token.
  return (
    status !== undefined &&
    status >= 400 &&
    status < 500 &&
    status !== 408 &&
    status !== 409 &&
    status !== 429
  );
}

async function requestAccessToken(): Promise<string> {
  const response = await refreshClient.post<ApiResponse<AuthTokens>>("/api/auth/refresh", {}, AUTH_PROXY);

  tokenStorage.setTokens(response.data.data);

  return response.data.data.accessToken;
}

/** One tab at a time, where the browser supports it. */
async function withRefreshLock(task: () => Promise<string>): Promise<string> {
  return typeof navigator !== "undefined" && navigator.locks
    ? await navigator.locks.request("astraquant.refresh", task)
    : task();
}

let refreshInFlight: Promise<string> | null = null;

/**
 * Exchanges the refresh cookie for a new one and returns a new access token.
 * Refresh tokens rotate (each one works once), so every caller in this tab
 * shares a single in-flight request and tabs take turns.
 */
export function refreshSession(): Promise<string> {
  if (!refreshInFlight) {
    refreshInFlight = withRefreshLock(async () => {
      if (!tokenStorage.hasSession()) {
        throw new Error("Not signed in");
      }

      try {
        return await requestAccessToken();
      } catch (error) {
        // Another tab won the race: its newer cookie is in place a moment later.
        if (axios.isAxiosError(error) && error.response?.status === 409) {
          await new Promise((resolve) => setTimeout(resolve, 1_000));

          return requestAccessToken();
        }

        throw error;
      }
    }).finally(() => {
      refreshInFlight = null;
    });
  }

  return refreshInFlight;
}

apiClient.interceptors.request.use((config) => {
  const accessToken = tokenStorage.getAccessToken();

  if (accessToken && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }

  return config;
});

apiClient.interceptors.response.use(
  (response) => {
    useConnectionStore.getState().setOffline(false);

    return response;
  },
  async (error: AxiosError) => {
    if (isNetworkError(error)) {
      useConnectionStore.getState().setOffline(true);
    } else if (error.response) {
      useConnectionStore.getState().setOffline(false);
    }

    const request = error.config as RetriableRequestConfig | undefined;

    if (
      !request ||
      error.response?.status !== 401 ||
      request._retried ||
      NO_REFRESH_PATHS.some((path) => request.url?.startsWith(path)) ||
      !tokenStorage.hasSession()
    ) {
      return Promise.reject(error);
    }

    request._retried = true;

    try {
      // If a parallel request already refreshed, reuse that token instead of rotating again.
      const current = tokenStorage.getAccessToken();
      const accessToken =
        current && request.headers.Authorization !== `Bearer ${current}`
          ? current
          : await refreshSession();

      request.headers.Authorization = `Bearer ${accessToken}`;

      return apiClient(request);
    } catch (refreshError) {
      // Only a refresh token the server rejected ends the session. A network
      // error or a 5xx keeps the user signed in: the request just fails.
      if (isRejectedTokenError(refreshError) || !tokenStorage.hasSession()) {
        sessionExpiredHandler?.();
      } else if (isNetworkError(refreshError)) {
        useConnectionStore.getState().setOffline(true);
      }

      return Promise.reject(refreshError);
    }
  },
);

/** Unwraps the backend success envelope. */
export async function unwrap<T>(
  request: Promise<{ data: ApiResponse<T> }>,
): Promise<T> {
  return (await request).data.data;
}

/** User-facing messages from a failed request (validation errors arrive as a list). */
export function getApiErrorMessages(error: unknown): string[] {
  if (axios.isAxiosError<ApiErrorResponse>(error)) {
    const message = error.response?.data?.message;

    if (Array.isArray(message) && message.length > 0) {
      return message;
    }

    if (typeof message === "string" && message.length > 0) {
      return [message];
    }

    if (!error.response) {
      return [
        "Unable to reach the AstraQuant server. Check your connection and try again.",
      ];
    }
  }

  return ["Something went wrong. Please try again."];
}
