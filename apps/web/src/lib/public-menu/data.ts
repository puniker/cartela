import "server-only";

import { apiRoutes } from "@cartela/shared/api-routes";
import { cacheLife, cacheTag } from "next/cache";

import { apiFetchAnonymous } from "@/lib/api/server";
import { getAllergens } from "@/lib/catalog/data";
import { MENU_CACHE_LIFE, menuSlugTag, menuTag } from "@/lib/menu/cache-tags";

import { normalizeAllergenCatalog, normalizePublicMenu } from "./normalize";
import type { AllergenCatalogEntry, PublicMenuResult } from "./types";

/*
 * Acceso a datos de la carta pública. Solo llamadas anónimas y nada de cookies/headers:
 * el resultado se comparte entre todos los visitantes.
 */

/**
 * Carta de un slug (ya en minúsculas), `GET /v1/public/menus/:slug`. Se cachea con
 * `menu-slug:<slug>` siempre y, si trae negocio (`ok` o carta oculta, `unpublished`), con
 * `menu:<business_id>`: las server actions del panel invalidan ambas (al volver a publicar, la
 * carta aparece al momento). Los errores de red/API se lanzan (no se cachean) y los recoge `error.tsx`.
 */
export async function getPublicMenu(slug: string): Promise<PublicMenuResult> {
  "use cache";
  cacheLife(MENU_CACHE_LIFE);
  cacheTag(menuSlugTag(slug));

  const raw = await apiFetchAnonymous<unknown>(apiRoutes.publicMenu(slug));
  const result = normalizePublicMenu(raw);
  if (result.status === "ok") cacheTag(menuTag(result.menu.business.id));
  if (result.status === "unpublished") cacheTag(menuTag(result.business.id));
  return result;
}

/** Catálogo de los 14 alérgenos con sus textos fijos por idioma (cacheado como catálogo). */
export async function getAllergenCatalog(): Promise<AllergenCatalogEntry[]> {
  return normalizeAllergenCatalog(await getAllergens());
}
