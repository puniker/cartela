import type { AllergenCode, CategoryTranslations, DishTranslations } from "@cartela/shared";

export type Category = {
  id: string;
  businessId: string;
  position: number;
  isVisible: boolean;
  translations: CategoryTranslations;
  createdAt: string;
  updatedAt: string;
};

export type CategoryChanges = Partial<Pick<Category, "translations" | "isVisible">>;

export type Dish = {
  id: string;
  businessId: string;
  categoryId: string;
  position: number;
  priceCents: number | null;
  /** Clave completa de almacenamiento (`dish-images/{business_id}/{id}/…`). */
  imagePath: string | null;
  isAvailable: boolean;
  translations: DishTranslations;
  /** Sin duplicados, en el orden oficial (`allergens.position`). */
  allergenCodes: AllergenCode[];
  createdAt: string;
  updatedAt: string;
};

export type DishChanges = Partial<
  Pick<Dish, "categoryId" | "position" | "priceCents" | "imagePath" | "isAvailable" | "translations">
>;

/** Posición de un elemento nuevo: al final (última + 1; 0 si no hay ninguno). */
export function nextPosition(maxPosition: number | null): number {
  return maxPosition === null ? 0 : maxPosition + 1;
}

/**
 * Reordenación (antiguos `reorder_*`): la lista debe ser exactamente el conjunto actual.
 * Devuelve `true` si lo es.
 */
export function isSameIdSet(requested: readonly string[], current: readonly string[]): boolean {
  if (requested.length !== current.length) return false;
  const set = new Set(current);
  return new Set(requested).size === requested.length && requested.every((id) => set.has(id));
}
