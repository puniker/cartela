import type { Permission } from "@cartela/shared";

import { AuthorizationPolicy } from "../../../domain/authorization";
import { DomainError } from "../../../domain/errors";
import type { AppContext, TenantContext } from "../../context";

/**
 * Resuelve el negocio de la petición: sin membresía → `not_member` (404, no revela si el
 * negocio existe); con membresía sin permiso → `not_owner` (403).
 */
export async function resolveTenant(
  ctx: AppContext,
  userId: string,
  businessId: string,
  permission: Permission,
): Promise<TenantContext> {
  const role = await ctx.uow.run((repos) => repos.memberships.findRole(businessId, userId));
  if (!role) throw new DomainError("not_member", "No tienes acceso a este local.");
  AuthorizationPolicy.assert(role, permission);
  return { businessId, userId, role };
}
