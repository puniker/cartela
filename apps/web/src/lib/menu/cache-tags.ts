/**
 * Etiquetas de caché de la carta pública (contrato §4). Módulo puro: lo pueden importar
 * tanto las funciones `'use cache'` (con `cacheTag`) como las server actions.
 */

/** Etiqueta de todos los datos cacheados de la carta de un negocio. */
export function menuTag(businessId: string): string {
  return `menu:${businessId}`;
}

/**
 * Etiqueta por slug (ampliación del contrato): la llevan también las respuestas
 * `redirect`/`not_found` de la carta pública, que no incluyen `business_id`.
 * Se invalida al crear un negocio o al cambiar su slug.
 */
export function menuSlugTag(slug: string): string {
  return `menu-slug:${slug.toLowerCase()}`;
}

/** Catálogos estáticos (alérgenos, plantillas). */
export const CATALOG_TAG = "catalog";

/**
 * Perfil de caché de la carta: TTL de seguridad de 1 h (revalidate), los cambios se ven
 * al momento por etiqueta. Usar con `cacheLife(MENU_CACHE_LIFE)`.
 */
export const MENU_CACHE_LIFE = { stale: 300, revalidate: 3600, expire: 86_400 } as const;

/** Catálogos: casi nunca cambian. */
export const CATALOG_CACHE_LIFE = { stale: 3600, revalidate: 86_400, expire: 604_800 } as const;
