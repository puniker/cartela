/**
 * Caché de la carta pública en la web (`'use cache'` + `cacheTag(menu:<business_id>)`). Las
 * mutaciones del panel la revalidan desde sus server actions; esto es para los cambios que hace
 * la propia API fuera de una petición (reinicio diario de agotados).
 */
export interface PublicMenuCache {
  /** Revalida la carta de esos negocios. Lanza si la web no lo confirma (el llamante reintenta). */
  revalidate(businessIds: readonly string[]): Promise<void>;
}
