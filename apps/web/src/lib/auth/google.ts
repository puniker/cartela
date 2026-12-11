import "server-only";

import { apiRoutes } from "@cartela/shared/api-routes";
import type { AuthProvidersResponse } from "@cartela/shared/auth";

import { apiFetch } from "@/lib/api/server";

/**
 * ¿Está configurado el acceso con Google en la API? (`GET /v1/auth/providers`).
 * Así no se manda al usuario a un error si aún no hay credenciales. Ante un fallo de red se
 * asume que sí: el inicio (`oauth/google/start`) responderá `oauth_unavailable` si no.
 */
export async function isGoogleAuthEnabled(): Promise<boolean> {
  try {
    const providers = await apiFetch<AuthProvidersResponse>(apiRoutes.authProviders(), {
      token: null,
      timeoutMs: 3000,
    });
    return providers.google === true;
  } catch {
    return true;
  }
}
