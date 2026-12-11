import "server-only";

import { apiRoutes } from "@cartela/shared/api-routes";
import type { BusinessMenuResponse } from "@cartela/shared/schemas";
import { cache } from "react";

import { apiFetch } from "@/lib/api/server";

/**
 * Carta completa de un negocio para el panel (`GET /v1/businesses/:id/menu`): incluye
 * categorías ocultas y platos agotados. Con la sesión del usuario (la API exige
 * `menu:read`). Memoizada por petición: editor de carta y cobertura de idiomas.
 */
export const getBusinessMenu = cache(
  async (businessId: string): Promise<BusinessMenuResponse> =>
    apiFetch<BusinessMenuResponse>(apiRoutes.businessMenu(businessId)),
);
