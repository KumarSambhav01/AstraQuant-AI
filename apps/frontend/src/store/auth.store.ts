import { create } from "zustand";

import { isRejectedTokenError, refreshSession } from "@/lib/api";
import { tokenStorage } from "@/lib/auth/token-storage";
import { queryClient } from "@/lib/query-client";
import { authService } from "@/services/auth.service";
import type {
  AuthUser,
  ChangePasswordPayload,
  LoginPayload,
  RegisterPayload,
  UpdateProfilePayload,
} from "@/types/auth";

export type AuthStatus = "idle" | "loading" | "authenticated" | "unauthenticated";

interface AuthState {
  status: AuthStatus;
  user: AuthUser | null;
  /** Set when the session ended on its own, so the login page can say why. */
  sessionExpired: boolean;

  /** Restores the session on page load from the stored refresh token. Runs once. */
  initialize: () => Promise<void>;
  login: (payload: LoginPayload) => Promise<void>;
  register: (payload: RegisterPayload) => Promise<void>;
  logout: () => void;
  updateProfile: (payload: UpdateProfilePayload) => Promise<void>;
  /** Other sessions are revoked server-side; this one continues with the new tokens. */
  changePassword: (payload: ChangePasswordPayload) => Promise<void>;
  /** Refresh failed mid-session: drop everything and send the user to /login. */
  expireSession: () => void;
  /** Another tab logged out: forget this tab's session without calling the API. */
  signOutLocally: () => void;
}

const signedOut = {
  status: "unauthenticated" as const,
  user: null,
};

export const useAuthStore = create<AuthState>((set, get) => {
  /** Stores tokens, then loads the profile. Leaves no half-signed-in state on failure. */
  const startSession = async (
    getTokens: () => Promise<{ accessToken: string; refreshToken: string }>,
  ): Promise<void> => {
    tokenStorage.setTokens(await getTokens());

    try {
      const user = await authService.getMe();

      set({ status: "authenticated", user, sessionExpired: false });
    } catch (error) {
      tokenStorage.clear();
      throw error;
    }
  };

  return {
    status: "idle",
    user: null,
    sessionExpired: false,

    initialize: async () => {
      // Guards against double runs (React Strict Mode): a rotated refresh token works only once.
      if (get().status !== "idle") {
        return;
      }

      set({ status: "loading" });

      if (!tokenStorage.getRefreshToken()) {
        set(signedOut);
        return;
      }

      try {
        await refreshSession();
        const user = await authService.getMe();

        set({ status: "authenticated", user });
      } catch (error) {
        // Keep the refresh token if the server was just unreachable; drop it if it was rejected.
        if (isRejectedTokenError(error)) {
          tokenStorage.clear();
        } else {
          tokenStorage.clearAccessToken();
        }

        set(signedOut);
      }
    },

    login: (payload) => startSession(() => authService.login(payload)),

    register: (payload) => startSession(() => authService.register(payload)),

    logout: () => {
      const refreshToken = tokenStorage.getRefreshToken();

      tokenStorage.clear();
      queryClient.clear();
      set({ ...signedOut, sessionExpired: false });

      // Revoke the server session in the background; the local logout doesn't wait for it.
      if (refreshToken) {
        authService.logout(refreshToken).catch(() => undefined);
      }
    },

    updateProfile: async (payload) => {
      const user = await authService.updateProfile(payload);

      set({ user });
    },

    changePassword: async (payload) => {
      tokenStorage.setTokens(await authService.changePassword(payload));
    },

    expireSession: () => {
      if (get().status !== "authenticated") {
        return;
      }

      tokenStorage.clear();
      queryClient.clear();
      set({ ...signedOut, sessionExpired: true });
    },

    signOutLocally: () => {
      tokenStorage.clearAccessToken();
      queryClient.clear();
      set({ ...signedOut, sessionExpired: false });
    },
  };
});
