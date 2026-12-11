import "server-only";

import { apiRoutes } from "@cartela/shared/api-routes";
import type { PutQrDesignRequest, QrDesignResponse } from "@cartela/shared/schemas";

import { apiFetch } from "@/lib/api/server";

/*
 * Diseño del QR en la API (`/v1/businesses/:businessId/qr-design`). Solo servidor: usa la
 * sesión de la cookie. Los errores se lanzan como `ApiError` (la server action los traduce
 * con `mapApiError`).
 */

/** Diseño guardado del negocio (o `DEFAULT_QR_DESIGN` con `updated_at: null` si nunca se guardó). */
export function getQrDesign(businessId: string): Promise<QrDesignResponse> {
  return apiFetch<QrDesignResponse>(apiRoutes.qrDesign(businessId));
}

/** Guarda el diseño completo (`PUT`, idempotente). Permiso `qr:write` (admin y personal). */
export function putQrDesign(businessId: string, design: PutQrDesignRequest): Promise<QrDesignResponse> {
  return apiFetch<QrDesignResponse>(apiRoutes.qrDesign(businessId), { method: "PUT", body: design });
}
