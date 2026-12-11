import "server-only";

import { apiRoutes } from "@cartela/shared/api-routes";
import type { Allergen, Template } from "@cartela/shared/schemas";
import { cacheLife, cacheTag } from "next/cache";

import { apiFetchAnonymous } from "@/lib/api/server";
import { CATALOG_CACHE_LIFE, CATALOG_TAG } from "@/lib/menu/cache-tags";

/*
 * Catálogos fijos (plantillas y los 14 alérgenos), públicos y casi inmutables: se cachean
 * con `'use cache'` + `CATALOG_TAG` y se piden sin sesión. Los errores no se cachean.
 */

/** `GET /v1/catalog/allergens`, por `position` (textos fijos en los 8 idiomas). */
export async function getAllergens(): Promise<Allergen[]> {
  "use cache";
  cacheLife(CATALOG_CACHE_LIFE);
  cacheTag(CATALOG_TAG);
  return apiFetchAnonymous<Allergen[]>(apiRoutes.catalogAllergens());
}

/** `GET /v1/catalog/templates`, por `position`. */
export async function getTemplates(): Promise<Template[]> {
  "use cache";
  cacheLife(CATALOG_CACHE_LIFE);
  cacheTag(CATALOG_TAG);
  return apiFetchAnonymous<Template[]>(apiRoutes.catalogTemplates());
}
