import { normalizeSlug, type SlugAvailabilityResponse } from "@cartela/shared";

import { SlugPolicy } from "../../../domain/slug-policy";
import type { AppContext } from "../../context";

/**
 * `GET /v1/slugs/availability`: `business_id` solo cuenta si el usuario es miembro (así
 * su slug actual y sus redirecciones cuentan como disponibles); si no, se ignora y no se
 * revela nada de otros negocios.
 */
export async function checkSlugAvailability(
  ctx: AppContext,
  userId: string,
  input: { slug: string; businessId: string | null },
): Promise<SlugAvailabilityResponse> {
  const slug = normalizeSlug(input.slug);
  return ctx.uow.run(async (repos) => {
    const isMember =
      input.businessId !== null && (await repos.memberships.findRole(input.businessId, userId)) !== null;
    const reason = await SlugPolicy.evaluate(slug, isMember ? input.businessId : null, repos.slugs);
    return { available: reason === null, reason };
  });
}
