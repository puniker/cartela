import type { Translations } from "@/lib/i18n/translations";

import { matchesSearch, normalizeSearch } from "./filters";

/*
 * Platos agotados y buscador rápido de Inicio («¿Se ha acabado algo?»). Funciones puras sobre
 * la carta ya cargada (categorías con sus platos en orden).
 */

type MinimalDish = { id: string; isAvailable: boolean; soldOutAt: string | null; translations: Translations };
type MinimalCategory<D extends MinimalDish> = { id: string; translations: Translations; dishes: readonly D[] };

/** Plato con su categoría (para «Raciones · agotado desde las 14:10»). */
export type DishInCategory<D extends MinimalDish, C extends MinimalCategory<D>> = { dish: D; category: C };

function flatten<D extends MinimalDish, C extends MinimalCategory<D>>(categories: readonly C[]): DishInCategory<D, C>[] {
  return categories.flatMap((category) => category.dishes.map((dish) => ({ dish, category })));
}

function timeOf(value: string | null): number {
  if (!value) return Number.NEGATIVE_INFINITY;
  const time = Date.parse(value);
  return Number.isNaN(time) ? Number.NEGATIVE_INFINITY : time;
}

/** Platos agotados, el último en agotarse primero (sin hora, al final y en el orden de la carta). */
export function soldOutDishes<D extends MinimalDish, C extends MinimalCategory<D>>(
  categories: readonly C[],
): DishInCategory<D, C>[] {
  return flatten<D, C>(categories)
    .map((entry, index) => ({ entry, index }))
    .filter(({ entry }) => !entry.dish.isAvailable)
    .sort((a, b) => timeOf(b.entry.dish.soldOutAt) - timeOf(a.entry.dish.soldOutAt) || a.index - b.index)
    .map(({ entry }) => entry);
}

/** Número de platos agotados de la carta (o de una categoría). */
export function countSoldOut(dishes: readonly { isAvailable: boolean }[]): number {
  return dishes.reduce((n, dish) => n + (dish.isAvailable ? 0 : 1), 0);
}

/**
 * Platos cuyo nombre (en cualquier idioma) contiene el texto, en el orden de la carta. Búsqueda
 * vacía → ninguno (en Inicio la lista solo aparece al escribir). `limit` acota la lista.
 */
export function searchMenuDishes<D extends MinimalDish, C extends MinimalCategory<D>>(
  categories: readonly C[],
  query: string,
  limit = 8,
): DishInCategory<D, C>[] {
  if (!normalizeSearch(query)) return [];
  return flatten<D, C>(categories)
    .filter(({ dish }) => matchesSearch(dish, query))
    .slice(0, limit);
}
