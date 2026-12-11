import type { UpdateBusinessResponse, updateBusinessRequestSchema } from "@cartela/shared";
import type { z } from "zod";

import { AuthorizationPolicy } from "../../../domain/authorization";
import { assertLanguageSettings, assertTemplateAllowed, type BusinessChanges } from "../../../domain/business";
import { DomainError } from "../../../domain/errors";
import { SlugPolicy } from "../../../domain/slug-policy";
import type { AppContext, TenantContext } from "../../context";
import { toBusinessSummary } from "../../mappers";

type UpdateBusinessInput = z.output<typeof updateBusinessRequestSchema>;

/**
 * `PATCH /v1/businesses/:businessId` (antiguos triggers de slug, redirecciones, plantilla
 * premium e idiomas), en una transacción:
 * - slug nuevo → libre (excluyendo los del propio negocio); el antiguo pasa a
 *   `slug_redirects` y se borra la redirección propia igual al nuevo;
 * - plantilla → existe y la permite el plan;
 * - `default_language` ∈ `enabled_languages` (con el estado actual si falta alguno);
 * - `accent_color`, `background_color` y `font_family` a `null` vuelven a «automático».
 * Un body vacío no cambia nada (`previous_slug: null`).
 */
export async function updateBusiness(
  ctx: AppContext,
  tenant: TenantContext,
  input: UpdateBusinessInput,
): Promise<UpdateBusinessResponse> {
  AuthorizationPolicy.assert(tenant.role, "business:update");
  const now = ctx.clock.now().toISOString();
  const { businessId } = tenant;

  return ctx.uow.run(async (repos) => {
    const current = await repos.businesses.findById(businessId);
    if (!current) throw new DomainError("not_member", "El local no existe.");

    const changes: BusinessChanges = {};
    if (input.name !== undefined) changes.name = input.name;
    if (input.location !== undefined) changes.location = input.location;
    if (input.primary_color !== undefined) changes.primaryColor = input.primary_color;
    if (input.accent_color !== undefined) changes.accentColor = input.accent_color;
    if (input.background_color !== undefined) changes.backgroundColor = input.background_color;
    if (input.font_family !== undefined) changes.fontFamily = input.font_family;
    if (input.is_published !== undefined) changes.isPublished = input.is_published;

    const slugChanged = input.slug !== undefined && input.slug !== current.slug;
    if (slugChanged && input.slug !== undefined) {
      await SlugPolicy.assertAvailable(input.slug, businessId, repos.slugs);
      changes.slug = input.slug;
    }

    if (input.template_id !== undefined) {
      assertTemplateAllowed(current.plan, await repos.catalog.findTemplate(input.template_id));
      changes.templateId = input.template_id;
    }

    if (input.enabled_languages !== undefined || input.default_language !== undefined) {
      const enabledLanguages = input.enabled_languages ?? current.enabledLanguages;
      const defaultLanguage = input.default_language ?? current.defaultLanguage;
      assertLanguageSettings(enabledLanguages, defaultLanguage);
      changes.enabledLanguages = enabledLanguages;
      changes.defaultLanguage = defaultLanguage;
    }

    if (Object.keys(changes).length === 0) {
      return { business: toBusinessSummary(current), previous_slug: null };
    }

    const updated = await repos.businesses.update(businessId, changes, now);
    if (!updated) throw new DomainError("not_member", "El local no existe.");

    if (slugChanged) {
      await repos.slugs.upsertRedirect(businessId, current.slug, now);
      await repos.slugs.deleteRedirect(businessId, updated.slug);
    }

    return { business: toBusinessSummary(updated), previous_slug: slugChanged ? current.slug : null };
  });
}
