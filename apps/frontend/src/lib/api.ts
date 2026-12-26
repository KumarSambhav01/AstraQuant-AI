import axios, {
  AxiosError,
  type AxiosInstance,
  type InternalAxiosRequestConfig,
} from "axios";

import { env } from "@/config/env";
import { tokenStorage } from "@/lib/auth/token-storage";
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

/** No interceptors: used only for /auth/refresh so a failing refresh can't loop. */
const refreshClient = createClient();

/** Auth endpoints whose 401 means "bad credentials/token", not "access token expired". */
const NO_REFRESH_PATHS = [
  "/auth/login",
  "/auth/register",
  "/auth/refresh",
  "/auth/logout",
];

type RetriableRequestConfig = InternalAxiosRequestConfig & {
  _retried?: boolean;
};

let sessionExpiredHandler: (() => void) | null = null;

/** The auth store registers this to log out and redirect when refresh fails. */
export function setSessionExpiredHandler(handler: (() => void) | null): void {
  sessionExpiredHandler = handler;
}

export function isUnauthorizedError(error: unknown): boolean {
  return axios.isAxiosError(error) && error.response?.status === 401;
}

/** 4xx from /auth/refresh means the refresh token itself is no longer valid. */
export function isRejectedTokenError(error: unknown): boolean {
  const status = axios.isAxiosError(error) ? error.response?.status : undefined;

  return status !== undefined && status >= 400 && status < 500;
}

async function requestTokens(refreshToken: string): Promise<AuthTokens> {
  const response = await refreshClient.post<ApiResponse<AuthTokens>>(
    "/auth/refresh",
    { refreshToken },
  );

  tokenStorage.setTokens(response.data.data);

  return response.data.data;
}

let refreshInFlight: Promise<string> | null = null;

/**
 * Exchanges the stored refresh token for a new pair and returns the new
 * access token. Refresh tokens rotate (each one works once), so every caller
 * shares a single in-flight request instead of sending its own.
 */
export function refreshSession(): Promise<string> {
  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      const used = tokenStorage.getRefreshToken();

      if (!used) {
        throw new Error("No refresh token");
      }

      try {
        return (await requestTokens(used)).accessToken;
      } catch (error) {
        // Another tab may have rotated the token meanwhile: retry once with the newer one.
        const latest = tokenStorage.getRefreshToken();

        if (isRejectedTokenError(error) && latest && latest !== used) {
          return (await requestTokens(latest)).accessToken;
        }

        throw error;
      }
    })().finally(() => {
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
  (response) => response,
  async (error: AxiosError) => {
    const request = error.config as RetriableRequestConfig | undefined;

    if (
      !request ||
      error.response?.status !== 401 ||
      request._retried ||
      NO_REFRESH_PATHS.some((path) => request.url?.startsWith(path)) ||
      !tokenStorage.getRefreshToken()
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
      sessionExpiredHandler?.();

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
