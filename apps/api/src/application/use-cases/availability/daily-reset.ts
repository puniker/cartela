import type { BusinessSummary } from "@cartela/shared";

import { AuthorizationPolicy } from "../../../domain/authorization";
import { dailyResetWindow } from "../../../domain/daily-reset";
import { DomainError } from "../../../domain/errors";
import type { AppContext, TenantContext } from "../../context";
import { toBusinessSummary } from "../../mappers";

/**
 * `PUT /v1/businesses/:businessId/daily-reset`: activa o desactiva el reinicio diario de
 * agotados. Es disponibilidad de la carta, así que basta `menu:write` (también el personal).
 * Al activarlo se da por aplicado el día de reinicio vigente: el primero será el de la próxima
 * mañana a las 06:00 (activarlo a media tarde no devuelve en el acto lo que se agotó a mediodía).
 */
export async function setDailyReset(
  ctx: AppContext,
  tenant: TenantContext,
  enabled: boolean,
): Promise<BusinessSummary> {
  AuthorizationPolicy.assert(tenant.role, "menu:write");
  const { businessId } = tenant;
  const now = ctx.clock.now();

  return ctx.uow.run(async (repos) => {
    const current = await repos.businesses.findById(businessId);
    if (!current) throw new DomainError("not_member", "El local no existe.");
    if (current.dailyResetEnabled === enabled) return toBusinessSummary(current);

    const updated = await repos.businesses.update(
      businessId,
      enabled ? { dailyResetEnabled: true, lastDailyResetOn: dailyResetWindow(now).day } : { dailyResetEnabled: false },
      now.toISOString(),
    );
    if (!updated) throw new DomainError("not_member", "El local no existe.");
    return toBusinessSummary(updated);
  });
}

export type DailyResetResult = {
  /** Día de reinicio vigente (fecha local de Madrid). */
  day: string;
  /** Negocios a los que se ha aplicado el reinicio en esta ejecución. */
  resetBusinessIds: string[];
  /** De esos, los que tenían platos agotados: su carta pública ha cambiado. */
  changedBusinessIds: string[];
};

/**
 * Tarea programada (sin sesión): aplica el reinicio diario pendiente a cada negocio con
 * `daily_reset_enabled`. Cada negocio va en su propia transacción y se «reserva» con
 * `last_daily_reset_on` (idempotente: varias ejecuciones o procesos no lo aplican dos veces).
 * Solo vuelven los platos agotados antes del corte de las 06:00. El fallo de un negocio se
 * registra y no impide los demás (se reintenta en la siguiente ejecución).
 */
export async function runDailyReset(ctx: AppContext): Promise<DailyResetResult> {
  const now = ctx.clock.now();
  const nowIso = now.toISOString();
  const { day, boundary } = dailyResetWindow(now);
  const soldOutBefore = boundary.toISOString();

  const due = await ctx.uow.run((repos) => repos.businesses.listDueForDailyReset(day));
  const resetBusinessIds: string[] = [];
  const changedBusinessIds: string[] = [];

  for (const businessId of due) {
    try {
      const restored = await ctx.uow.run(async (repos) => {
        if (!(await repos.businesses.claimDailyReset(businessId, day))) return null;
        return repos.dishes.restoreSoldOut(businessId, soldOutBefore, nowIso);
      });
      if (restored === null) continue;
      resetBusinessIds.push(businessId);
      if (restored > 0) changedBusinessIds.push(businessId);
    } catch (error) {
      ctx.logger.error({ err: error, businessId, day }, "No se pudo aplicar el reinicio diario de agotados");
    }
  }

  if (resetBusinessIds.length > 0) {
    ctx.logger.info(
      { day, businesses: resetBusinessIds.length, changed: changedBusinessIds.length },
      "Reinicio diario de agotados aplicado",
    );
  }
  return { day, resetBusinessIds, changedBusinessIds };
}

/**
 * Pide a la web que revalide la carta pública de esos negocios. Tolerante a fallos: registra
 * el error y devuelve `false` (quien llama decide si reintenta).
 */
export async function revalidatePublicMenus(ctx: AppContext, businessIds: readonly string[]): Promise<boolean> {
  if (businessIds.length === 0) return true;
  try {
    await ctx.publicMenuCache.revalidate(businessIds);
    return true;
  } catch (error) {
    ctx.logger.warn(
      { err: error, businesses: businessIds.length },
      "No se pudo revalidar la carta pública en la web",
    );
    return false;
  }
}
