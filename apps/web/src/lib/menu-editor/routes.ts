import { BASE_LANGUAGE, type AppLanguage } from "@cartela/shared/languages";

/** Rutas del editor de carta en el panel (spec rediseno-v4 D10: Idiomas es una pestaña de Carta). */
export const MENU_PATH = "/panel/carta";
export const MENU_LANGUAGES_PATH = "/panel/carta/idiomas";

/** Carta con una categoría elegida (`?categoria=`). */
export function categoryHref(categoryId: string): string {
  return `${MENU_PATH}?categoria=${encodeURIComponent(categoryId)}`;
}

/** Editor de un plato, opcionalmente abierto en un idioma (`?idioma=fr`, desde «Traducir»). */
export function dishHref(dishId: string, lang?: AppLanguage | null): string {
  const base = `${MENU_PATH}/platos/${encodeURIComponent(dishId)}`;
  return lang && lang !== BASE_LANGUAGE ? `${base}?idioma=${lang}` : base;
}

/** Nuevo plato, opcionalmente en una categoría. */
export function newDishHref(categoryId?: string | null): string {
  const base = `${MENU_PATH}/platos/nuevo`;
  return categoryId ? `${base}?categoria=${encodeURIComponent(categoryId)}` : base;
}
