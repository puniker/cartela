import { timingSafeEqual } from "node:crypto";

import { apiRoutes } from "@cartela/shared/api-routes";
import type { AuthRedirectResponse } from "@cartela/shared/auth";
import { NextResponse, type NextRequest } from "next/server";

import { apiFetch, isApiError } from "@/lib/api/server";
import { setSessionCookie } from "@/lib/api/session-cookie";
import { resolvePostLoginPath } from "@/lib/auth/post-login";
import { countMembershipsWithToken } from "@/lib/auth/session";
import { OAUTH_STATE_COOKIE } from "@/lib/cookies";
import { getApiEnv, getSiteUrl } from "@/lib/env";
import { safeNextPath } from "@/lib/navigation";

/** Comparación en tiempo constante del `state` recibido con el de la cookie. */
function sameState(received: string, expected: string): boolean {
  const a = Buffer.from(received);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Vuelta de Google (`redirect_uri` = `${WEB_BASE_URL}/auth/callback`): valida `state` contra
 * la cookie `cartela_oauth_state`, canjea `code` en la API, fija la cookie de sesión y
 * redirige a `next` (solo rutas internas) o al destino post-login (`/panel` u `/onboarding`).
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const expectedState = request.cookies.get(OAUTH_STATE_COOKIE)?.value;

  const loginWithError = (error: string) => {
    const response = NextResponse.redirect(new URL(`/login?error=${encodeURIComponent(error)}`, origin));
    response.cookies.delete(OAUTH_STATE_COOKIE);
    return response;
  };

  if (!getApiEnv()) return loginWithError("config");
  if (searchParams.get("error") || !code || !state || !expectedState || !sameState(state, expectedState)) {
    return loginWithError("google");
  }

  let result: AuthRedirectResponse;
  try {
    result = await apiFetch<AuthRedirectResponse>(apiRoutes.authGoogleCallback(), {
      method: "POST",
      body: { code, state },
      token: null,
    });
  } catch (error) {
    const errorCode = isApiError(error) ? error.code : null;
    if (errorCode === "oauth_unavailable") return loginWithError("google-no-disponible");
    if (errorCode === "network_error") return loginWithError("servidor");
    // Cuenta con contraseña y email sin verificar: no se vincula (plan, Anexo C).
    if (errorCode === "account_exists_unverified") return loginWithError("cuenta-sin-verificar");
    return loginWithError("google");
  }

  const next = safeNextPath(result.next, { siteUrl: getSiteUrl() });
  const destination = await resolvePostLoginPath(next, () => countMembershipsWithToken(result.session.token));
  const response = NextResponse.redirect(new URL(destination, origin));
  response.cookies.delete(OAUTH_STATE_COOKIE);
  setSessionCookie(response.cookies, result.session);
  return response;
}
