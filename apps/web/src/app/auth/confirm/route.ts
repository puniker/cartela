import { apiRoutes } from "@cartela/shared/api-routes";
import { isOpaqueToken, type AuthRedirectResponse } from "@cartela/shared/auth";
import { NextResponse, type NextRequest } from "next/server";

import { apiFetch, isApiError } from "@/lib/api/server";
import { setResetCookie, setSessionCookie } from "@/lib/api/session-cookie";
import { resolvePostLoginPath } from "@/lib/auth/post-login";
import { countMembershipsWithToken } from "@/lib/auth/session";
import { getApiEnv, getSiteUrl } from "@/lib/env";
import { safeNextPath } from "@/lib/navigation";

/**
 * Enlaces de los emails que envía la API:
 * - `/auth/confirm?type=signup&token=…`: verifica el email, abre sesión y lleva al destino
 *   guardado con el token (`next`) o a `/panel` / `/onboarding`.
 * - `/auth/confirm?type=recovery&token=…`: guarda el token en la cookie httpOnly
 *   `cartela_reset` (15 min) y lleva a `/restablecer`, sin dejarlo en la URL.
 * Funciona aunque el email se abra en otro dispositivo.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const token = searchParams.get("token");
  const type = searchParams.get("type");

  const loginWithError = (error: string) => NextResponse.redirect(new URL(`/login?error=${error}`, origin));

  if (!getApiEnv()) return loginWithError("config");
  if (!isOpaqueToken(token) || (type !== "signup" && type !== "recovery")) {
    return loginWithError("enlace");
  }

  if (type === "recovery") {
    const response = NextResponse.redirect(new URL("/restablecer", origin));
    setResetCookie(response.cookies, token);
    return response;
  }

  let result: AuthRedirectResponse;
  try {
    result = await apiFetch<AuthRedirectResponse>(apiRoutes.authVerifyEmail(), {
      method: "POST",
      body: { token },
      token: null,
    });
  } catch (error) {
    return loginWithError(isApiError(error) && error.code === "network_error" ? "servidor" : "enlace");
  }

  const next = safeNextPath(result.next, { siteUrl: getSiteUrl() });
  const destination = await resolvePostLoginPath(next, () => countMembershipsWithToken(result.session.token));
  const response = NextResponse.redirect(new URL(destination, origin));
  setSessionCookie(response.cookies, result.session);
  return response;
}
