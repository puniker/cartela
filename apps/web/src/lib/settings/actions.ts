"use server";

import { apiRoutes } from "@cartela/shared/api-routes";
import { isUuid } from "@cartela/shared/common";
import type { BusinessSummary, UpdateBusinessResponse } from "@cartela/shared/schemas";
import { refresh } from "next/cache";

import type { ActionResult } from "@/lib/actions";
import { apiFetch, isApiError } from "@/lib/api/server";
import { getMembershipFor } from "@/lib/auth/session";
import { mapApiError, messageForCode } from "@/lib/errors";
import { revalidateMenu } from "@/lib/menu/revalidate";

import { getTemplateOptions } from "./templates";
import {
  SETTINGS_MESSAGES,
  settingsFieldErrors,
  validateSettingsPatch,
  type BusinessSettingsPatch,
} from "./validation";

/**
 * Guarda una sección de ajustes del local (o el diseño de la carta). Solo el administrador
 * (la API lo vuelve a comprobar). Revalida la carta pública; si cambia el slug, también el
 * antiguo y el nuevo para que `/c/<antiguo>` pase a redirigir (308) al momento.
 * Devuelve el negocio normalizado por la API (colores en mayúsculas...).
 */
export async function updateBusinessSettingsAction(
  businessId: string,
  patch: BusinessSettingsPatch,
): Promise<ActionResult<{ slug: string; business: BusinessSummary }>> {
  if (!isUuid(businessId)) return { ok: false, error: messageForCode("not_owner") };
  const membership = await getMembershipFor(businessId, { permission: "business:update" });
  if (!membership) return { ok: false, error: messageForCode("not_owner") };
  const { business } = membership;

  const changesTemplate = Boolean(patch && typeof patch === "object" && patch.template_id !== undefined);
  const templates = changesTemplate ? await getTemplateOptions() : undefined;
  if (templates === null) return { ok: false, error: messageForCode("network_error") };

  const result = validateSettingsPatch(patch, {
    current: { enabled_languages: business.enabled_languages, default_language: business.default_language },
    templates,
  });
  if (!result.ok) {
    return { ok: false, error: "Revisa los campos marcados.", fieldErrors: result.fieldErrors };
  }
  if (Object.keys(result.update).length === 0) return { ok: false, error: SETTINGS_MESSAGES.noChanges };

  let response: UpdateBusinessResponse;
  try {
    response = await apiFetch<UpdateBusinessResponse>(apiRoutes.business(businessId), {
      method: "PATCH",
      body: result.update,
    });
  } catch (error) {
    const message = mapApiError(error);
    return { ok: false, error: message, fieldErrors: fieldErrorsFor(error, message) };
  }

  const newSlug = response.business.slug;
  const previousSlug = response.previous_slug ?? (newSlug !== business.slug ? business.slug : null);
  revalidateMenu(businessId, previousSlug ? { slugs: [previousSlug, newSlug] } : {});
  refresh();
  return { ok: true, data: { slug: newSlug, business: response.business } };
}

function fieldErrorsFor(error: unknown, message: string) {
  return isApiError(error) ? settingsFieldErrors(error.code, error.fieldErrors, message) : undefined;
}
