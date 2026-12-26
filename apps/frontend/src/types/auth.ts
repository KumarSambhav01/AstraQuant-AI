/** Returned by /api/auth/register, login, refresh and change-password (the refresh token stays in a cookie). */
export interface AuthTokens {
  accessToken: string;
}

export interface AuthMessage {
  message: string;
}

export type TourStatus = "pending" | "completed" | "skipped";

/** Returned by GET /auth/me. Dates arrive as ISO strings. */
export interface AuthUser {
  id: string;
  name: string;
  email: string;
  /** ISO 4217 code amounts are shown in (default USD). */
  displayCurrency: string;
  /** Guided tour: "pending" offers it on login; completed/skipped don't. */
  tourStatus: TourStatus;
  /** The dashboard "Get started" checklist was hidden. */
  checklistHidden: boolean;
  /** What the user calls the voice assistant (default "Astra"). Plain data. */
  assistantName: string;
  /** Voice help mode: spoken page summaries, labels read aloud, larger controls. */
  voiceHelp: boolean;
  /** The first-login voice welcome was shown (finished or skipped). */
  voiceWelcomeSeen: boolean;
  /** Release key of the last "What's new" card closed ('' = none). */
  whatsNewSeen: string;
  isActive: boolean;
  emailVerified: boolean;
  /** The server can send email (verification and reset links). */
  emailAvailable: boolean;
  createdAt: string;
  updatedAt: string;
}

/** Body of POST /auth/login (backend LoginDto). */
export interface LoginPayload {
  email: string;
  password: string;
}

/** Body of POST /auth/register (backend RegisterDto). */
export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
}

/** Body of PATCH /auth/me (backend UpdateProfileDto). Email cannot change. */
export interface UpdateProfilePayload {
  name?: string;
  displayCurrency?: string;
  tourStatus?: TourStatus;
  checklistHidden?: boolean;
  assistantName?: string;
  voiceHelp?: boolean;
  voiceWelcomeSeen?: boolean;
  whatsNewSeen?: string;
}

/** Body of POST /auth/change-password (backend ChangePasswordDto). */
export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
}

/** Body of POST /auth/reset-password (backend ResetPasswordDto). */
export interface ResetPasswordPayload {
  token: string;
  newPassword: string;
}
