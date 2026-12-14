import { BASE_LANGUAGE } from "@cartela/shared/languages";

import { getTranslation, type Translations } from "@/lib/i18n/translations";

/** Nombre en castellano para el panel (con texto de reserva si faltara). */
export function baseName(translations: Translations | null | undefined, fallback: string): string {
  return getTranslation(translations, BASE_LANGUAGE, "name") || fallback;
}

export function dishName(dish: { translations: Translations }): string {
  return baseName(dish.translations, "Plato sin nombre");
}

export function categoryName(category: { translations: Translations }): string {
  return baseName(category.translations, "Categoría sin nombre");
}

export function dishCountLabel(count: number): string {
  return count === 1 ? "1 plato" : `${count} platos`;
}

/** Consecuencia de borrar una categoría (§7.10). */
export function deleteCategoryDescription(dishCount: number): string {
  const dishes =
    dishCount === 0
      ? "No tiene platos."
      : dishCount === 1
        ? "Se borrará también su plato."
        : `Se borrarán también sus ${dishCount} platos.`;
  return `${dishes} Se quitará de la carta en todos los idiomas. No se puede deshacer.`;
}

export function categoryCountLabel(count: number): string {
  return count === 1 ? "1 categoría" : `${count} categorías`;
}

/** «2 agotados» / «1 agotado». */
export function soldOutCountLabel(count: number): string {
  return count === 1 ? "1 agotado" : `${count} agotados`;
}

/** Subtítulo de la Carta: «6 categorías · 32 platos». */
export function menuSummaryLabel(categoryCount: number, dishCount: number): string {
  return `${categoryCountLabel(categoryCount)} · ${dishCountLabel(dishCount)}`;
}

/** Cabecera de una categoría: «7 platos · 2 agotados» (sin agotados: «7 platos»). */
export function categoryStatsLabel(dishCount: number, soldOut: number): string {
  return soldOut > 0 ? `${dishCountLabel(dishCount)} · ${soldOutCountLabel(soldOut)}` : dishCountLabel(dishCount);
}

/** Resultados del buscador: «2 resultados», «1 resultado», «Ningún resultado». */
export function resultCountLabel(count: number): string {
  if (count === 0) return "Ningún resultado";
  return count === 1 ? "1 resultado" : `${count} resultados`;
}
