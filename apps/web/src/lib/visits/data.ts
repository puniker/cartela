import "server-only";

import { apiRoutes } from "@cartela/shared/api-routes";
import type { VisitStats } from "@cartela/shared/schemas";
import { unstable_rethrow } from "next/navigation";

import { apiFetch, isApiError } from "@/lib/api/server";

/*
 * Estadísticas de visitas del panel (`GET /v1/businesses/:businessId/visits?month=YYYY-MM`,
 * permiso `visits:read`: administrador y personal). Solo servidor: usa la sesión de la cookie.
 */

/**
 * Inicio no espera a las visitas más que esto: la tarjeta es secundaria y la página se pinta en
 * bloque (como el resto del panel), así que una API lenta no puede retrasar Inicio los 10 s del
 * timeout por defecto de `apiFetch`.
 */
export const HOME_VISITS_TIMEOUT_MS = 2000;

/**
 * Cifras de un mes (`YYYY-MM`); sin mes, el mes en curso en Madrid. Lanza `ApiError`.
 * `timeoutMs`: por defecto, el de `apiFetch` (10 s).
 */
export function getVisitStats(businessId: string, month?: string, options: { timeoutMs?: number } = {}): Promise<VisitStats> {
  return apiFetch<VisitStats>(apiRoutes.businessVisits(businessId, month ? { month } : {}), options);
}

/**
 * Para Inicio: las cifras del mes en curso o `null` si la API falla o tarda más de
 * `HOME_VISITS_TIMEOUT_MS` (Inicio se pinta sin la tarjeta de Visitas, spec §7.2). Los errores
 * de Next (redirecciones…) se relanzan.
 */
export async function getVisitStatsOrNull(businessId: string): Promise<VisitStats | null> {
  try {
    return await getVisitStats(businessId, undefined, { timeoutMs: HOME_VISITS_TIMEOUT_MS });
  } catch (error) {
    unstable_rethrow(error);
    console.error("[panel] no se han podido cargar las visitas:", isApiError(error) ? error.code : "error");
    return null;
  }
}
