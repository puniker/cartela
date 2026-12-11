import type { BusinessSummary } from "@cartela/shared";

import { AuthorizationPolicy } from "../../../domain/authorization";
import { DomainError } from "../../../domain/errors";
import { isLogoKeyOf } from "../../../domain/storage-keys";
import type { AppContext, TenantContext } from "../../context";
import { toBusinessSummary } from "../../mappers";
import { deleteFilesQuietly } from "../../services/files";

/**
 * `PUT /v1/businesses/:businessId/logo`: la clave debe estar en `logos/{businessId}/` y
 * existir (`invalid_path` si no). Borra el fichero anterior tras confirmar.
 */
export async function setBusinessLogo(
  ctx: AppContext,
  tenant: TenantContext,
  path: string | null,
): Promise<BusinessSummary> {
  AuthorizationPolicy.assert(tenant.role, "business:update");
  const { businessId } = tenant;

  if (path !== null && (!isLogoKeyOf(path, businessId) || !(await ctx.files.exists(path)))) {
    throw new DomainError("invalid_path", "La ruta del logo no es válida.");
  }

  const now = ctx.clock.now().toISOString();
  const { business, previous } = await ctx.uow.run(async (repos) => {
    const current = await repos.businesses.findById(businessId);
    if (!current) throw new DomainError("not_member", "El local no existe.");
    if (current.logoPath === path) return { business: current, previous: null };
    const updated = await repos.businesses.update(businessId, { logoPath: path }, now);
    if (!updated) throw new DomainError("not_member", "El local no existe.");
    return { business: updated, previous: current.logoPath };
  });

  await deleteFilesQuietly(ctx, [previous]);
  return toBusinessSummary(business);
}
