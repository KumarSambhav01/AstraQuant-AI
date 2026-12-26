import { apiClient, unwrap } from "@/lib/api";
import type { ApiResponse } from "@/types/api";
import type {
  AuthTokens,
  AuthUser,
  LoginPayload,
  RegisterPayload,
} from "@/types/auth";

export const authService = {
  login: (payload: LoginPayload): Promise<AuthTokens> =>
    unwrap(apiClient.post<ApiResponse<AuthTokens>>("/auth/login", payload)),

  register: (payload: RegisterPayload): Promise<AuthTokens> =>
    unwrap(apiClient.post<ApiResponse<AuthTokens>>("/auth/register", payload)),

  getMe: (): Promise<AuthUser> =>
    unwrap(apiClient.get<ApiResponse<AuthUser>>("/auth/me")),

  logout: (refreshToken: string): Promise<{ message: string }> =>
    unwrap(
      apiClient.post<ApiResponse<{ message: string }>>("/auth/logout", {
        refreshToken,
      }),
    ),
};
