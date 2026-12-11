"use server";

import { apiRoutes } from "@cartela/shared/api-routes";
import { isUuid } from "@cartela/shared/common";
import { isKeyInFolder, STORAGE_PREFIXES } from "@cartela/shared/images";
import type { BusinessSummary, SlugAvailabilityResponse } from "@cartela/shared/schemas";
import { refresh } from "next/cache";

import type { ActionResult } from "@/lib/actions";
import { apiFetch } from "@/lib/api/server";
import { mapApiError } from "@/lib/errors";
import { revalidateMenu } from "@/lib/menu/revalidate";

/**
 * Guarda (o quita, con `null`) el logo del negocio tras subirlo con ticket
 * (`uploadImage` de `@/lib/api/upload`). Solo el administrador (lo comprueba la API, que
 * además borra el fichero anterior). Revalida la carta. Reutilizable desde onboarding y ajustes.
 */
export async function setBusinessLogoAction(businessId: string, logoPath: string | null): Promise<ActionResult> {
  if (!isUuid(businessId)) return { ok: false, error: mapApiError({ code: "not_member" }) };
  if (logoPath !== null && (typeof logoPath !== "string" || !isKeyInFolder(logoPath, STORAGE_PREFIXES.logo, businessId))) {
    return { ok: false, error: "La ruta del logo no es válida." };
  }

  try {
    await apiFetch<BusinessSummary>(apiRoutes.businessLogo(businessId), { method: "PUT", body: { path: logoPath } });
  } catch (error) {
    return { ok: false, error: mapApiError(error) };
  }

  revalidateMenu(businessId);
  refresh();
  return { ok: true };
}

/**
 * Disponibilidad de un slug (`GET /v1/slugs/availability`). Con `businessId` (al editar un
 * negocio existente) su propio slug cuenta como libre. Solo lectura: no revalida nada.
 */
export async function checkSlugAvailabilityAction(
  slug: string,
  businessId?: string,
): Promise<ActionResult<SlugAvailabilityResponse>> {
  if (typeof slug !== "string" || slug.length > 200) {
    return { ok: true, data: { available: false, reason: "slug_invalid" } };
  }
  try {
    const data = await apiFetch<SlugAvailabilityResponse>(
      apiRoutes.slugAvailability({ slug, ...(isUuid(businessId) ? { business_id: businessId } : {}) }),
    );
    return { ok: true, data };
  } catch (error) {
    return { ok: false, error: mapApiError(error) };
  }
}
