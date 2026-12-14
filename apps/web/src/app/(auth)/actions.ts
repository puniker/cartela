"use server";

import { apiRoutes } from "@cartela/shared/api-routes";
import {
  EMAIL_MAX_LENGTH,
  EMAIL_PATTERN,
  MAX_PASSWORD_LENGTH,
  MIN_PASSWORD_LENGTH,
  type AuthSuccessResponse,
  type OAuthStartResponse,
  type PasswordResetRequestedResponse,
} from "@cartela/shared/auth";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { formString, type FormState } from "@/lib/actions";
import { apiFetch, isApiError } from "@/lib/api/server";
import { clearAuthCookies, setOAuthStateCookie, setSessionCookie } from "@/lib/api/session-cookie";
import { isGoogleAuthEnabled } from "@/lib/auth/google";
import { EMAIL_EXISTS_MESSAGE } from "@/lib/auth/constants";
import { resolvePostLoginPath } from "@/lib/auth/post-login";
import { countMembershipsWithToken } from "@/lib/auth/session";
import { RESET_COOKIE, SESSION_COOKIE } from "@/lib/cookies";
import { getApiEnv } from "@/lib/env";
import { mapApiError, NOT_CONFIGURED_ERROR } from "@/lib/errors";
import { safeNextPath } from "@/lib/navigation";

/*
 * Acciones de acceso. Hablan con la API de auth (plan §6.2) y guardan el token de sesión en
 * la cookie httpOnly `cartela_sesion`. Verificar el email es opcional (plan, Anexo C): ni el
 * registro ni el login esperan a la confirmación. Salvo el registro (`email_exists`, inevitable),
 * los mensajes no revelan si una cuenta existe.
 */

const INVALID_EMAIL = "Escribe un email válido.";
const PASSWORD_LENGTH = `La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.`;
const PASSWORD_TOO_LONG = `La contraseña no puede superar los ${MAX_PASSWORD_LENGTH} caracteres.`;
const RESET_LINK_EXPIRED =
  "El enlace ha caducado o ya se ha usado. Solicita uno nuevo desde «He olvidado mi contraseña».";

function nextFrom(formData: FormData): string | null {
  return safeNextPath(formString(formData, "next"));
}

function isValidEmail(email: string): boolean {
  return email.length <= EMAIL_MAX_LENGTH && EMAIL_PATTERN.test(email);
}

function codeOf(error: unknown): string | null {
  return isApiError(error) ? error.code : null;
}

export async function loginAction(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!getApiEnv()) return { error: NOT_CONFIGURED_ERROR };
  const email = formString(formData, "email").toLowerCase();
  const password = String(formData.get("password") ?? "");
  const next = nextFrom(formData);
  const values = { email };

  const fieldErrors: Record<string, string> = {};
  if (!isValidEmail(email)) fieldErrors.email = INVALID_EMAIL;
  if (!password) fieldErrors.password = "Escribe tu contraseña.";
  if (Object.keys(fieldErrors).length) return { fieldErrors, values };

  let result: AuthSuccessResponse;
  try {
    result = await apiFetch<AuthSuccessResponse>(apiRoutes.authLogin(), {
      method: "POST",
      body: { email, password },
      token: null,
    });
  } catch (error) {
    const code = codeOf(error);
    return {
      // Contraseña demasiado larga o email raro: mismo mensaje que credenciales incorrectas.
      error: mapApiError(code === "validation_failed" ? { code: "invalid_credentials" } : error),
      values,
    };
  }

  setSessionCookie(await cookies(), result.session);
  redirect(await resolvePostLoginPath(next, () => countMembershipsWithToken(result.session.token)));
}

export async function signupAction(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!getApiEnv()) return { error: NOT_CONFIGURED_ERROR };
  const email = formString(formData, "email").toLowerCase();
  const password = String(formData.get("password") ?? "");
  const acceptedPrivacy = formData.get("privacy") === "on";
  const next = nextFrom(formData);
  const values = { email };

  const fieldErrors: Record<string, string> = {};
  if (!isValidEmail(email)) fieldErrors.email = INVALID_EMAIL;
  if (password.length < MIN_PASSWORD_LENGTH) fieldErrors.password = PASSWORD_LENGTH;
  else if (password.length > MAX_PASSWORD_LENGTH) fieldErrors.password = PASSWORD_TOO_LONG;
  if (!acceptedPrivacy) fieldErrors.privacy = "Debes aceptar la política de privacidad para crear la cuenta.";
  if (Object.keys(fieldErrors).length) return { fieldErrors, values };

  // La cuenta se crea con la sesión abierta. `next` solo viaja si lo hay: la API lo guarda
  // para el enlace de verificación (opcional), y sin él `/auth/confirm` decide panel u onboarding.
  let result: AuthSuccessResponse;
  try {
    result = await apiFetch<AuthSuccessResponse>(apiRoutes.authSignup(), {
      method: "POST",
      body: { email, password, accepted_privacy: true, ...(next ? { next } : {}) },
      token: null,
    });
  } catch (error) {
    const code = codeOf(error);
    if (code === "invalid_email") return { fieldErrors: { email: INVALID_EMAIL }, values };
    if (code === "weak_password") return { fieldErrors: { password: mapApiError(error) }, values };
    if (code === "email_exists") return { error: mapApiError(error), message: EMAIL_EXISTS_MESSAGE, values };
    return { error: mapApiError(error), values };
  }

  setSessionCookie(await cookies(), result.session);
  // Cuenta nueva: sin `next`, `/onboarding` (no tiene negocios todavía).
  redirect(await resolvePostLoginPath(next, async () => 0));
}

/**
 * Inicio de sesión con Google: la API devuelve la URL de autorización y un `state` que se
 * guarda en la cookie httpOnly `cartela_oauth_state` (10 min) para validarlo a la vuelta
 * en `/auth/callback`.
 */
export async function googleSignInAction(formData: FormData): Promise<void> {
  const next = nextFrom(formData);
  const back = (code: string) => {
    const params = new URLSearchParams({ error: code });
    if (next) params.set("next", next);
    return `/login?${params.toString()}`;
  };

  if (!getApiEnv()) redirect(back("config"));
  if (!(await isGoogleAuthEnabled())) redirect(back("google-no-disponible"));

  let start: OAuthStartResponse;
  try {
    start = await apiFetch<OAuthStartResponse>(apiRoutes.authGoogleStart(), {
      method: "POST",
      body: next ? { next } : {},
      token: null,
    });
  } catch (error) {
    const code = codeOf(error);
    redirect(back(code === "oauth_unavailable" ? "google-no-disponible" : code === "network_error" ? "servidor" : "google"));
  }

  let authorizationUrl: URL;
  try {
    authorizationUrl = new URL(start.authorization_url);
  } catch {
    redirect(back("google"));
  }
  if (authorizationUrl.protocol !== "https:") redirect(back("google"));

  setOAuthStateCookie(await cookies(), start.state);
  redirect(authorizationUrl.toString());
}

export async function recoverPasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!getApiEnv()) return { error: NOT_CONFIGURED_ERROR };
  const email = formString(formData, "email").toLowerCase();
  if (!isValidEmail(email)) {
    return { fieldErrors: { email: INVALID_EMAIL }, values: { email } };
  }
  try {
    await apiFetch<PasswordResetRequestedResponse>(apiRoutes.authPasswordResetRequest(), { method: "POST", body: { email }, token: null });
  } catch (error) {
    // Solo se muestran los límites de envíos y los fallos de conexión: el resto no revela
    // si la cuenta existe (la API ya responde 202 siempre).
    const code = codeOf(error);
    if (code === "rate_limited" || code === "network_error" || code === "not_configured") {
      return { error: mapApiError(error), values: { email } };
    }
  }
  return {
    ok: true,
    message: `Si existe una cuenta con ${email}, recibirás un email con un enlace para crear una contraseña nueva.`,
    // El formulario sigue a la vista bajo el aviso («Recuperar contraseña»): repinta el email.
    values: { email },
  };
}

/**
 * Nueva contraseña con el token del enlace (cookie httpOnly `cartela_reset`, la fija
 * `/auth/confirm`). La API abre sesión y revoca las demás.
 */
export async function resetPasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!getApiEnv()) return { error: NOT_CONFIGURED_ERROR };
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  const fieldErrors: Record<string, string> = {};
  if (password.length < MIN_PASSWORD_LENGTH) fieldErrors.password = PASSWORD_LENGTH;
  else if (password.length > MAX_PASSWORD_LENGTH) fieldErrors.password = PASSWORD_TOO_LONG;
  if (password !== confirm) fieldErrors.confirm = "Las contraseñas no coinciden.";
  if (Object.keys(fieldErrors).length) return { fieldErrors };

  const cookieStore = await cookies();
  const token = cookieStore.get(RESET_COOKIE)?.value;
  if (!token) return { error: RESET_LINK_EXPIRED };

  let result: AuthSuccessResponse;
  try {
    result = await apiFetch<AuthSuccessResponse>(apiRoutes.authPasswordResetComplete(), {
      method: "POST",
      body: { token, password },
      token: null,
    });
  } catch (error) {
    const code = codeOf(error);
    if (code === "token_invalid") {
      cookieStore.delete(RESET_COOKIE);
      return { error: RESET_LINK_EXPIRED };
    }
    if (code === "weak_password") return { fieldErrors: { password: mapApiError(error) } };
    return { error: mapApiError(error) };
  }

  cookieStore.delete(RESET_COOKIE);
  setSessionCookie(cookieStore, result.session);
  const destination = await resolvePostLoginPath(null, () => countMembershipsWithToken(result.session.token));
  redirect(`${destination}?aviso=contrasena-actualizada`);
}

export async function signOutAction(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (token && getApiEnv()) {
    try {
      await apiFetch(apiRoutes.authLogout(), { method: "POST", token, timeoutMs: 5000 });
    } catch {
      // Aunque la API no responda, la cookie se borra: la sesión caduca sola a los 30 días.
    }
  }
  clearAuthCookies(cookieStore);
  redirect("/login?aviso=sesion-cerrada");
}
