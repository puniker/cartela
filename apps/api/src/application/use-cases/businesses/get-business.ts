import type { BusinessSummary } from "@cartela/shared";

import { AuthorizationPolicy } from "../../../domain/authorization";
import { DomainError } from "../../../domain/errors";
import type { AppContext, TenantContext } from "../../context";
import { toBusinessSummary } from "../../mappers";

/** `GET /v1/businesses/:businessId`. */
export async function getBusiness(ctx: AppContext, tenant: TenantContext): Promise<BusinessSummary> {
  AuthorizationPolicy.assert(tenant.role, "business:read");
  const business = await ctx.uow.run((repos) => repos.businesses.findById(tenant.businessId));
  if (!business) throw new DomainError("not_member", "El local no existe.");
  return toBusinessSummary(business);
}
