import { create } from "zustand";

import { isRejectedTokenError, refreshSession } from "@/lib/api";
import { useConnectionStore } from "@/store/connection.store";
import { tokenStorage } from "@/lib/auth/token-storage";
import { queryClient } from "@/lib/query-client";
import { authService } from "@/services/auth.service";
import type {
  AuthTokens,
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

  /** Restores the session on page load from the refresh cookie. Runs once. */
  initialize: () => Promise<void>;
  login: (payload: LoginPayload) => Promise<void>;
  register: (payload: RegisterPayload) => Promise<void>;
  logout: () => void;
  updateProfile: (payload: UpdateProfilePayload) => Promise<void>;
  /** Other sessions are revoked server-side; this one continues with the new tokens. */
  changePassword: (payload: ChangePasswordPayload) => Promise<void>;
  /** Deletes the account and all its data on the server, then signs out. */
  deleteAccount: (password: string) => Promise<void>;
  /** Re-reads the profile (e.g. after confirming the email). */
  reloadUser: () => Promise<void>;
  /** Refresh failed mid-session: drop everything and send the user to /login. */
  expireSession: () => void;
  /** Another tab logged out: forget this tab's session without calling the API. */
  signOutLocally: () => void;
}

/** Session restore retries while the server is unreachable: 2 s, 4 s, 8 s … capped at 15 s. */
const RESTORE_RETRY_MAX_MS = 15_000;
const SLOW_RESTORE_MS = 6_000;
const restoreDelay = (attempt: number): number =>
  Math.min(2_000 * 2 ** attempt, RESTORE_RETRY_MAX_MS);

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const signedOut = {
  status: "unauthenticated" as const,
  user: null,
};

export const useAuthStore = create<AuthState>((set, get) => {
  /** Stores tokens, then loads the profile. Leaves no half-signed-in state on failure. */
  const startSession = async (
    getTokens: () => Promise<AuthTokens>,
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

      const legacyToken = tokenStorage.takeLegacyToken();

      if (legacyToken) authService.revokeLegacyToken(legacyToken).catch(() => undefined);

      if (!tokenStorage.hasSession()) {
        set(signedOut);
        return;
      }

      // A network error or a 5xx never signs the user out: keep the
      // session and retry until the server answers.
      for (let attempt = 0; ; attempt += 1) {
        // The refresh call waits for a sleeping server: say so meanwhile.
        const slow = setTimeout(
          () => useConnectionStore.getState().setOffline(true),
          SLOW_RESTORE_MS,
        );

        try {
          await refreshSession();
          const user = await authService.getMe();

          useConnectionStore.getState().setOffline(false);
          set({ status: "authenticated", user });

          return;
        } catch (error) {
          if (isRejectedTokenError(error) || !tokenStorage.hasSession()) {
            tokenStorage.clear();
            set(signedOut);

            return;
          }

          // Another tab logged out or this one was reset meanwhile.
          if (get().status !== "loading") return;

          useConnectionStore.getState().setOffline(true);
          await wait(restoreDelay(attempt));
        } finally {
          clearTimeout(slow);
        }
      }
    },

    login: (payload) => startSession(() => authService.login(payload)),

    register: (payload) => startSession(() => authService.register(payload)),

    logout: () => {
      tokenStorage.clear();
      queryClient.clear();
      set({ ...signedOut, sessionExpired: false });

      // Revoke the server session in the background; the local logout doesn't wait for it.
      authService.logout().catch(() => undefined);
    },

    updateProfile: async (payload) => {
      const user = await authService.updateProfile(payload);

      set({ user });
    },

    changePassword: async (payload) => {
      tokenStorage.setTokens(await authService.changePassword(payload));
    },

    deleteAccount: async (password) => {
      await authService.deleteAccount(password);
      get().logout();
    },

    reloadUser: async () => {
      set({ user: await authService.getMe() });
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
