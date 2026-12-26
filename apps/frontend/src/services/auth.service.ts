import { apiClient, unwrap } from "@/lib/api";
import type { ApiResponse } from "@/types/api";
import type {
  AuthTokens,
  AuthUser,
  ChangePasswordPayload,
  LoginPayload,
  RegisterPayload,
  UpdateProfilePayload,
} from "@/types/auth";

export const authService = {
  login: (payload: LoginPayload): Promise<AuthTokens> =>
    unwrap(apiClient.post<ApiResponse<AuthTokens>>("/auth/login", payload)),

  register: (payload: RegisterPayload): Promise<AuthTokens> =>
    unwrap(apiClient.post<ApiResponse<AuthTokens>>("/auth/register", payload)),

  getMe: (): Promise<AuthUser> =>
    unwrap(apiClient.get<ApiResponse<AuthUser>>("/auth/me")),

  updateProfile: (payload: UpdateProfilePayload): Promise<AuthUser> =>
    unwrap(apiClient.patch<ApiResponse<AuthUser>>("/auth/me", payload)),

  /** Signs out every other session; returns new tokens for this one. */
  changePassword: (payload: ChangePasswordPayload): Promise<AuthTokens> =>
    unwrap(apiClient.post<ApiResponse<AuthTokens>>("/auth/change-password", payload)),

  logout: (refreshToken: string): Promise<{ message: string }> =>
    unwrap(
      apiClient.post<ApiResponse<{ message: string }>>("/auth/logout", {
        refreshToken,
      }),
    ),
};
