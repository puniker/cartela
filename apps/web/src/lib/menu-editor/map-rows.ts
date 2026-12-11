import { isAllergenCode } from "@cartela/shared/allergens";

import { sortAllergenCodes } from "@/components/allergens/allergen-codes";
import { toTranslations } from "@/lib/i18n/translations";

import type { AllergenOption, EditorCategory, EditorDish } from "./types";

/** Categorías y platos tal y como llegan de `GET /v1/businesses/:id/menu` (y catálogo de alérgenos). */
export type CategoryRow = { id: string; position: number; is_visible: boolean; translations: unknown };
export type DishRow = {
  id: string;
  category_id: string;
  position: number;
  price: number | string | null;
  image_path: string | null;
  is_available: boolean;
  translations: unknown;
  allergen_codes?: readonly string[] | null;
};
export type AllergenRow = { code: string; position: number; texts: unknown };

function byPosition<T extends { position: number }>(a: T, b: T): number {
  return a.position - b.position;
}

function toPrice(value: number | string | null): number | null {
  if (value === null || value === "") return null;
  const n = typeof value === "string" ? Number(value) : value;
  return Number.isFinite(n) ? n : null;
}

export function mapDishRow(row: DishRow): EditorDish {
  return {
    id: row.id,
    categoryId: row.category_id,
    position: row.position,
    price: toPrice(row.price),
    imagePath: row.image_path,
    isAvailable: row.is_available,
    translations: toTranslations(row.translations),
    allergens: sortAllergenCodes(row.allergen_codes ?? []),
  };
}

/** Agrupa platos por categoría, ambos ordenados por `position`. Platos huérfanos se descartan. */
export function mapMenuRows(categories: readonly CategoryRow[], dishes: readonly DishRow[]): EditorCategory[] {
  const byCategory = new Map<string, EditorDish[]>();
  for (const row of dishes) {
    const list = byCategory.get(row.category_id) ?? [];
    list.push(mapDishRow(row));
    byCategory.set(row.category_id, list);
  }
  return [...categories].sort(byPosition).map((c) => ({
    id: c.id,
    position: c.position,
    isVisible: c.is_visible,
    translations: toTranslations(c.translations),
    dishes: (byCategory.get(c.id) ?? []).sort(byPosition),
  }));
}

/** Catálogo de alérgenos con el texto fijo en castellano (orden oficial de la tabla). */
export function mapAllergenOptions(rows: readonly AllergenRow[]): AllergenOption[] {
  return [...rows]
    .sort(byPosition)
    .filter((row) => isAllergenCode(row.code))
    .map((row) => {
      const texts = row.texts && typeof row.texts === "object" ? (row.texts as Record<string, unknown>) : {};
      const es = typeof texts.es === "string" && texts.es.trim() ? texts.es : row.code;
      return { code: row.code as AllergenOption["code"], label: es };
    });
}
