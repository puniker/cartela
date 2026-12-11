/** Entidades de autenticación (plan §2.3 y §3.1). Fechas ISO-8601 UTC. */

export type User = {
  id: string;
  /** Siempre en minúsculas. */
  email: string;
  emailVerifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export const AUTH_PROVIDERS = ["password", "google"] as const;
export type AuthProviderName = (typeof AUTH_PROVIDERS)[number];

export type Authority = {
  id: string;
  userId: string;
  provider: AuthProviderName;
  /** google: `sub` del id_token; password: el id del usuario. */
  providerSubject: string;
  passwordHash: string | null;
  createdAt: string;
  lastUsedAt: string | null;
};

export type Session = {
  id: string;
  userId: string;
  tokenHash: string;
  createdAt: string;
  expiresAt: string;
  lastSeenAt: string;
  userAgent: string | null;
  ip: string | null;
};

export type AuthTokenPurpose = "email_verification" | "password_reset";

export type AuthToken = {
  id: string;
  userId: string;
  purpose: AuthTokenPurpose;
  tokenHash: string;
  nextPath: string | null;
  createdAt: string;
  expiresAt: string;
  usedAt: string | null;
};

export type OAuthState = {
  stateHash: string;
  provider: "google";
  codeVerifier: string;
  nonce: string;
  nextPath: string | null;
  createdAt: string;
  expiresAt: string;
};

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
export const DAY_MS = 24 * HOUR_MS;

/** Caducidad de los tokens de un solo uso. */
export const AUTH_TOKEN_TTL_MS: Record<AuthTokenPurpose, number> = {
  email_verification: 24 * HOUR_MS,
  password_reset: HOUR_MS,
};

export const OAUTH_STATE_TTL_MS = 10 * MINUTE_MS;

/** `last_seen_at` de la sesión se actualiza como mucho una vez por minuto. */
export const SESSION_TOUCH_INTERVAL_MS = MINUTE_MS;

export const SESSION_USER_AGENT_MAX_LENGTH = 512;
export const SESSION_IP_MAX_LENGTH = 64;

export function isEmailVerified(user: User): boolean {
  return user.emailVerifiedAt !== null;
}

export function addMs(date: Date, ms: number): Date {
  return new Date(date.getTime() + ms);
}
