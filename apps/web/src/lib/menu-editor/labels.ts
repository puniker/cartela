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
