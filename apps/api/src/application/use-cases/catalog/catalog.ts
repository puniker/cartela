import type { Allergen, Template } from "@cartela/shared";

import type { AppContext } from "../../context";

/** `GET /v1/catalog/templates`, por `position`. */
export function listTemplates(ctx: AppContext): Promise<Template[]> {
  return ctx.uow.run((repos) => repos.catalog.listTemplates());
}

/** `GET /v1/catalog/allergens`, por `position`, con los 8 idiomas. */
export function listAllergens(ctx: AppContext): Promise<Allergen[]> {
  return ctx.uow.run((repos) => repos.catalog.listAllergens());
}
