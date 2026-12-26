import { apiClient, AUTH_PROXY, unwrap } from "@/lib/api";
import type { ApiResponse } from "@/types/api";
import type {
  AuthMessage,
  AuthTokens,
  AuthUser,
  ChangePasswordPayload,
  LoginPayload,
  RegisterPayload,
  ResetPasswordPayload,
  UpdateProfilePayload,
} from "@/types/auth";

/** Often the first call after a break: a sleeping backend needs up to a minute. */
const SLOW = { timeout: 60_000 } as const;

export const authService = {
  login: (payload: LoginPayload): Promise<AuthTokens> =>
    unwrap(apiClient.post<ApiResponse<AuthTokens>>("/api/auth/login", payload, AUTH_PROXY)),

  register: (payload: RegisterPayload): Promise<AuthTokens> =>
    unwrap(apiClient.post<ApiResponse<AuthTokens>>("/api/auth/register", payload, AUTH_PROXY)),

  getMe: (): Promise<AuthUser> =>
    unwrap(apiClient.get<ApiResponse<AuthUser>>("/auth/me")),

  updateProfile: (payload: UpdateProfilePayload): Promise<AuthUser> =>
    unwrap(apiClient.patch<ApiResponse<AuthUser>>("/auth/me", payload)),

  /** Signs out every other session; returns new tokens for this one. */
  changePassword: (payload: ChangePasswordPayload): Promise<AuthTokens> =>
    unwrap(apiClient.post<ApiResponse<AuthTokens>>("/api/auth/change-password", payload, AUTH_PROXY)),

  logout: (): Promise<unknown> => apiClient.post("/api/auth/logout", {}, AUTH_PROXY),

  /** Ends a session whose token an older version kept in the browser. */
  revokeLegacyToken: (refreshToken: string): Promise<unknown> =>
    apiClient.post("/auth/logout", { refreshToken }),

  forgotPassword: (email: string): Promise<AuthMessage> =>
    unwrap(apiClient.post<ApiResponse<AuthMessage>>("/auth/forgot-password", { email }, SLOW)),

  resetPassword: (payload: ResetPasswordPayload): Promise<AuthMessage> =>
    unwrap(apiClient.post<ApiResponse<AuthMessage>>("/auth/reset-password", payload, SLOW)),

  verifyEmail: (token: string): Promise<AuthMessage> =>
    unwrap(apiClient.post<ApiResponse<AuthMessage>>("/auth/verify-email", { token }, SLOW)),

  resendVerification: (): Promise<AuthMessage> =>
    unwrap(apiClient.post<ApiResponse<AuthMessage>>("/auth/resend-verification", {}, SLOW)),

  deleteAccount: (password: string): Promise<AuthMessage> =>
    unwrap(apiClient.delete<ApiResponse<AuthMessage>>("/auth/me", { data: { password }, ...SLOW })),
};
