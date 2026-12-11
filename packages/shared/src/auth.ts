import type { Membership } from "./schemas/businesses";

/** Política de contraseñas (plan §6.2). Longitud en unidades de `String.length`, como la web. */
export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 128;

export const EMAIL_MAX_LENGTH = 254;
/** Mismo patrón que usaba la BD para los emails de invitación. */
export const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export const NEXT_PATH_MAX_LENGTH = 512;

/** Tokens opacos de un solo uso (verificación de email, restablecimiento, subida): base64url. */
export const OPAQUE_TOKEN_PATTERN = /^[A-Za-z0-9_-]+$/;
export const OPAQUE_TOKEN_MIN_LENGTH = 16;
export const OPAQUE_TOKEN_MAX_LENGTH = 256;

export function isOpaqueToken(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length >= OPAQUE_TOKEN_MIN_LENGTH &&
    value.length <= OPAQUE_TOKEN_MAX_LENGTH &&
    OPAQUE_TOKEN_PATTERN.test(value)
  );
}

/**
 * Ruta interna a la que volver tras verificar el email o entrar con Google: empieza por `/`,
 * sin `//`, barras invertidas ni caracteres de control. La web la sanea antes (`safeNextPath`).
 */
export function isInternalPath(value: string): boolean {
  return (
    value.length <= NEXT_PATH_MAX_LENGTH &&
    value.startsWith("/") &&
    !value.startsWith("//") &&
    !/[\\\u0000-\u001f\u007f]/.test(value)
  );
}

// -----------------------------------------------------------------------------
// Responses
// -----------------------------------------------------------------------------

export type SessionUser = { id: string; email: string; email_verified: boolean };

/** `token` va a la cookie `cartela_sesion`; `expires_at` en ISO-8601 UTC. */
export type AuthSession = { token: string; expires_at: string };

export type AuthProvidersResponse = { password: true; google: boolean };

/** `POST /v1/auth/resend-verification` (202): no revela si la cuenta existe. */
export type VerificationSentResponse = { status: "verification_sent" };

/** `POST /v1/auth/password-reset/request` (202): no revela si la cuenta existe. */
export type PasswordResetRequestedResponse = { status: "reset_requested" };

/** `POST /v1/auth/signup` (201), `login` y `password-reset/complete`. */
export type AuthSuccessResponse = { session: AuthSession; user: SessionUser };

/** `POST /v1/auth/verify-email` y `oauth/google/callback`. */
export type AuthRedirectResponse = AuthSuccessResponse & { next: string | null };

export type OAuthStartResponse = { authorization_url: string; state: string };

/** `GET /v1/me`: membresías por antigüedad. */
export type MeResponse = { user: SessionUser; memberships: Membership[] };
