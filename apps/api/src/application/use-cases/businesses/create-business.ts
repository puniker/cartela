import {
  DEFAULT_ENABLED_LANGUAGES,
  DEFAULT_PRIMARY_COLOR,
  DEFAULT_TEMPLATE_ID,
  BASE_LANGUAGE,
  type BusinessSummary,
  type createBusinessRequestSchema,
} from "@cartela/shared";
import type { z } from "zod";

import type { Business } from "../../../domain/business";
import { SlugPolicy } from "../../../domain/slug-policy";
import type { AppContext } from "../../context";
import { toBusinessSummary } from "../../mappers";

type CreateBusinessInput = z.output<typeof createBusinessRequestSchema>;

/**
 * `POST /v1/businesses` (antiguo `create_business`): plan `free`, plantilla
 * `DEFAULT_TEMPLATE_ID` (siempre explícita: el DEFAULT de la columna es de V1 y ya no existe),
 * idiomas `{es,en}`, sin reinicio diario y el creador como `admin`, todo en una transacción.
 */
export async function createBusiness(ctx: AppContext, userId: string, input: CreateBusinessInput): Promise<BusinessSummary> {
  const now = ctx.clock.now().toISOString();

  return ctx.uow.run(async (repos) => {
    await SlugPolicy.assertAvailable(input.slug, null, repos.slugs);

    const business: Business = {
      id: ctx.ids.uuid(),
      name: input.name,
      slug: input.slug,
      logoPath: null,
      location: input.location ?? null,
      templateId: DEFAULT_TEMPLATE_ID,
      primaryColor: DEFAULT_PRIMARY_COLOR,
      accentColor: null,
      backgroundColor: null,
      fontFamily: null,
      defaultLanguage: BASE_LANGUAGE,
      enabledLanguages: [...DEFAULT_ENABLED_LANGUAGES],
      plan: "free",
      isPublished: true,
      dailyResetEnabled: false,
      lastDailyResetOn: null,
      createdBy: userId,
      createdAt: now,
      updatedAt: now,
    };

    await repos.businesses.insert(business);
    await repos.memberships.insert(business.id, { userId, role: "admin", createdAt: now });
    return toBusinessSummary(business);
  });
}
