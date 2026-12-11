import type { AuthSession } from "@cartela/shared/auth";

import {
  CURRENT_BUSINESS_COOKIE,
  OAUTH_STATE_COOKIE,
  OAUTH_STATE_MAX_AGE_SECONDS,
  RESET_COOKIE,
  RESET_MAX_AGE_SECONDS,
  SESSION_COOKIE,
  SESSION_MAX_AGE_SECONDS,
} from "@/lib/cookies";

/*
 * Opciones de las cookies de auth. Módulo puro: funciona igual con `cookies()` de
 * `next/headers` (Server Actions) que con `response.cookies` de un Route Handler.
 */

export type CookieOptions = {
  httpOnly: boolean;
  secure: boolean;
  sameSite: "lax";
  path: string;
  maxAge: number;
};

/** Cualquier almacén de cookies con `set`/`delete` (cookies() de next/headers o NextResponse.cookies). */
export type CookieWriter = {
  set(name: string, value: string, options: CookieOptions): unknown;
  delete(name: string): unknown;
};

function baseOptions(maxAge: number): CookieOptions {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    // Lax: viaja en la navegación de vuelta desde Google o desde el email, no en peticiones cruzadas.
    sameSite: "lax",
    path: "/",
    maxAge,
  };
}

/**
 * Segundos de vida de la cookie de sesión: hasta `expires_at` de la API, con un máximo de
 * 30 días. Si la fecha no es válida, los 30 días.
 */
export function sessionMaxAge(expiresAt: string | null | undefined, now: number = Date.now()): number {
  const expires = expiresAt ? Date.parse(expiresAt) : Number.NaN;
  if (!Number.isFinite(expires)) return SESSION_MAX_AGE_SECONDS;
  const seconds = Math.floor((expires - now) / 1000);
  return Math.max(0, Math.min(seconds, SESSION_MAX_AGE_SECONDS));
}

export function setSessionCookie(store: CookieWriter, session: AuthSession): void {
  store.set(SESSION_COOKIE, session.token, baseOptions(sessionMaxAge(session.expires_at)));
}

export function setOAuthStateCookie(store: CookieWriter, state: string): void {
  store.set(OAUTH_STATE_COOKIE, state, baseOptions(OAUTH_STATE_MAX_AGE_SECONDS));
}

export function setResetCookie(store: CookieWriter, token: string): void {
  store.set(RESET_COOKIE, token, baseOptions(RESET_MAX_AGE_SECONDS));
}

/** Al cerrar sesión: sesión, negocio seleccionado y cookies técnicas de auth. */
export function clearAuthCookies(store: CookieWriter): void {
  for (const name of [SESSION_COOKIE, CURRENT_BUSINESS_COOKIE, OAUTH_STATE_COOKIE, RESET_COOKIE]) {
    store.delete(name);
  }
}
