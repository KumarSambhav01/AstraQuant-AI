/** Returned by POST /auth/register, /auth/login and /auth/refresh. */
export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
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
  isActive: boolean;
  emailVerified: boolean;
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
}

/** Body of POST /auth/change-password (backend ChangePasswordDto). */
export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
}
