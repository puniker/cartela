import { isValidSlugFormat, normalizeDeviceLanguage, normalizeSlug, type VisitSource } from "@cartela/shared";

import { DomainError } from "../../../domain/errors";
import { visitLocalTime } from "../../../domain/visits";
import type { AppContext } from "../../context";

export type RecordMenuVisitInput = { source: VisitSource; device_language?: string | null };

/**
 * `POST /v1/public/menus/:slug/visits` (sin sesión): cuenta una apertura de la carta pública.
 * El slug puede ser el actual o uno antiguo (cuenta para el negocio actual, como la redirección
 * 308 de la web). Slug no válido, inexistente o carta oculta → `not_found`. Fecha, hora y día
 * de la semana locales de Madrid con el reloj de la API. No se guarda nada del visitante.
 */
export async function recordMenuVisit(ctx: AppContext, rawSlug: string, input: RecordMenuVisitInput): Promise<void> {
  const slug = normalizeSlug(rawSlug);
  if (!isValidSlugFormat(slug)) throw new DomainError("not_found", "La carta no existe.");

  const now = ctx.clock.now();
  const local = visitLocalTime(now);

  await ctx.uow.run(async (repos) => {
    let business = await repos.publicMenu.findBusinessBySlug(slug);
    if (!business) {
      const currentSlug = await repos.publicMenu.findPublishedRedirectSlug(slug);
      if (currentSlug) business = await repos.publicMenu.findBusinessBySlug(currentSlug);
    }
    if (!business?.isPublished) throw new DomainError("not_found", "La carta no existe o está oculta.");

    await repos.menuVisits.insert(business.id, {
      visitedAt: now.toISOString(),
      localDate: local.date,
      localHour: local.hour,
      localWeekday: local.weekday,
      deviceLanguage: normalizeDeviceLanguage(input.device_language),
      source: input.source,
    });
  });
}
