import type { AppLanguage } from "@cartela/shared/languages";

import type { Translations } from "@/lib/i18n/translations";

import { isDishUntranslated } from "./progress";

/*
 * Filtros y buscador de la carta (spec rediseno-v4 D12): en el cliente, sobre los datos ya
 * cargados. Funciones puras.
 */

export const DISH_FILTERS = ["all", "sold-out", "no-photo", "untranslated"] as const;
export type DishFilter = (typeof DISH_FILTERS)[number];

export const DISH_FILTER_LABELS: Record<DishFilter, string> = {
  all: "Todos",
  "sold-out": "Agotados",
  "no-photo": "Sin foto",
  untranslated: "Sin traducir",
};

export function isDishFilter(value: unknown): value is DishFilter {
  return typeof value === "string" && (DISH_FILTERS as readonly string[]).includes(value);
}

type FilterableDish = { translations: Translations; isAvailable: boolean; imagePath: string | null };

/** Minúsculas, sin tildes ni diéresis y con los espacios normalizados («Pulpo á» → «pulpo a»). */
export function normalizeSearch(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase("es-ES")
    .replace(/\s+/g, " ")
    .trim();
}

/** El nombre del plato (en cualquier idioma) contiene el texto buscado. Búsqueda vacía = todos. */
export function matchesSearch(dish: { translations: Translations }, query: string): boolean {
  const needle = normalizeSearch(query);
  if (!needle) return true;
  return Object.values(dish.translations).some((entry) => {
    const name = entry?.name;
    return typeof name === "string" && normalizeSearch(name).includes(needle);
  });
}

export function matchesFilter(dish: FilterableDish, filter: DishFilter, languages: readonly AppLanguage[]): boolean {
  switch (filter) {
    case "all":
      return true;
    case "sold-out":
      return !dish.isAvailable;
    case "no-photo":
      return !dish.imagePath;
    case "untranslated":
      return isDishUntranslated(dish, languages);
  }
}

/** Contadores de los chips de filtro (sin aplicar la búsqueda). */
export function countByFilter(dishes: readonly FilterableDish[], languages: readonly AppLanguage[]): Record<DishFilter, number> {
  const counts: Record<DishFilter, number> = { all: 0, "sold-out": 0, "no-photo": 0, untranslated: 0 };
  for (const dish of dishes) {
    for (const filter of DISH_FILTERS) if (matchesFilter(dish, filter, languages)) counts[filter] += 1;
  }
  return counts;
}

/** Platos que cumplen el filtro y la búsqueda, en el mismo orden. */
export function filterDishes<T extends FilterableDish>(
  dishes: readonly T[],
  options: { query: string; filter: DishFilter; languages: readonly AppLanguage[] },
): T[] {
  return dishes.filter(
    (dish) => matchesFilter(dish, options.filter, options.languages) && matchesSearch(dish, options.query),
  );
}

/** Hay búsqueda o filtro activos (la lista no es la carta completa: no se puede reordenar). */
export function isFiltering(query: string, filter: DishFilter): boolean {
  return filter !== "all" || normalizeSearch(query) !== "";
}
