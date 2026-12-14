import {
  BASE_LANGUAGE,
  TRANSLATION_NAME_MAX_LENGTH,
  type AllergenCode,
  type CategoryTranslations,
  type DishTranslations,
} from "@cartela/shared";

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
  /** ISO-8601 UTC: desde cuándo está agotado; `null` si está disponible. */
  soldOutAt: string | null;
  translations: DishTranslations;
  /** Sin duplicados, en el orden oficial (`allergens.position`). */
  allergenCodes: AllergenCode[];
  createdAt: string;
  updatedAt: string;
};

export type DishChanges = Partial<
  Pick<Dish, "categoryId" | "position" | "priceCents" | "imagePath" | "isAvailable" | "soldOutAt" | "translations">
>;

/**
 * Disponibilidad con su hora de agotado: al pasar a agotado se anota `now`; al volver a
 * disponible se quita. Si no cambia (`current === next`) se conserva la hora que hubiera.
 * `current = null`: plato nuevo.
 */
export function availabilityChange(
  current: Pick<Dish, "isAvailable" | "soldOutAt"> | null,
  nextAvailable: boolean,
  now: string,
): Pick<Dish, "isAvailable" | "soldOutAt"> {
  if (nextAvailable) return { isAvailable: true, soldOutAt: null };
  if (current && !current.isAvailable) return { isAvailable: false, soldOutAt: current.soldOutAt ?? now };
  return { isAvailable: false, soldOutAt: now };
}

export const COPY_NAME_SUFFIX = " (copia)";

/**
 * Nombre en castellano de un plato duplicado: «<nombre> (copia)», recortando el nombre para
 * no pasar de `TRANSLATION_NAME_MAX_LENGTH` caracteres (code points, como la validación).
 */
export function copyName(name: string): string {
  const room = TRANSLATION_NAME_MAX_LENGTH - [...COPY_NAME_SUFFIX].length;
  const base = [...name.trim()].slice(0, room).join("").trimEnd();
  return `${base}${COPY_NAME_SUFFIX}`;
}

/** Traducciones de la copia: iguales, con «(copia)» en el nombre en castellano. */
export function copyDishTranslations(translations: DishTranslations): DishTranslations {
  const base = translations[BASE_LANGUAGE] ?? {};
  return { ...translations, [BASE_LANGUAGE]: { ...base, name: copyName(base.name ?? "") } };
}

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
