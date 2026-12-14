import { BASE_LANGUAGE, type AppLanguage } from "@cartela/shared/languages";

import { getLanguageInfo } from "@/lib/i18n/languages";
import { getIncompleteLanguages, type Translations } from "@/lib/i18n/translations";

import { DISH_FIELDS } from "./translations";

/*
 * Estado de traducción de los platos (panel: filas de la carta, Inicio y Carta · Idiomas).
 * Un plato está traducido a un idioma cuando tiene el nombre y, si en castellano tiene
 * descripción, también la descripción (`getTranslationStatus` de `lib/i18n/translations`).
 * Solo cuentan los platos: las categorías se traducen en su diálogo.
 */

type Translatable = { translations: Translations };

/** Idiomas activos distintos del castellano (los que se traducen). */
export function targetLanguages(languages: readonly AppLanguage[]): AppLanguage[] {
  return languages.filter((lang) => lang !== BASE_LANGUAGE);
}

/** Idiomas activos (sin el castellano) a los que le falta algo al plato. */
export function missingDishLanguages(dish: Translatable, languages: readonly AppLanguage[]): AppLanguage[] {
  return getIncompleteLanguages(dish.translations, targetLanguages(languages), DISH_FIELDS);
}

/** Al plato le falta la traducción en algún idioma activo (filtro «Sin traducir»). */
export function isDishUntranslated(dish: Translatable, languages: readonly AppLanguage[]): boolean {
  return missingDishLanguages(dish, languages).length > 0;
}

/**
 * Texto del estado de traducción de una fila de plato, con los nombres de los idiomas en su
 * propia lengua: «Traducido a 5 de 5 idiomas» (cuenta el castellano), «Falta: Français»,
 * «Faltan: Français, Deutsch» o «Faltan: Français, Deutsch y 2 más». `null` si la carta solo
 * está en castellano (no hay nada que traducir).
 */
export function dishTranslationLabel(dish: Translatable, languages: readonly AppLanguage[]): string | null {
  const total = new Set<AppLanguage>([BASE_LANGUAGE, ...languages]).size;
  if (total <= 1) return null;
  const missing = missingDishLanguages(dish, languages);
  if (missing.length === 0) return `Traducido a ${total} de ${total} idiomas`;
  const names = missing.map((lang) => getLanguageInfo(lang).nativeName);
  const shown = names.slice(0, 2).join(", ");
  const rest = names.length - 2;
  return `${names.length === 1 ? "Falta" : "Faltan"}: ${shown}${rest > 0 ? ` y ${rest} más` : ""}`;
}

export type LanguageProgress<T> = {
  lang: AppLanguage;
  /** Platos con la traducción completa en `lang`. */
  translated: number;
  total: number;
  /** Platos a los que les falta algo en `lang`, en el orden recibido. */
  pending: T[];
};

/** Progreso de traducción de los platos en un idioma (el castellano siempre está completo). */
export function languageProgress<T extends Translatable>(dishes: readonly T[], lang: AppLanguage): LanguageProgress<T> {
  const pending =
    lang === BASE_LANGUAGE ? [] : dishes.filter((dish) => getIncompleteLanguages(dish.translations, [lang], DISH_FIELDS).length > 0);
  return { lang, translated: dishes.length - pending.length, total: dishes.length, pending };
}

/**
 * Traducciones pendientes de la carta: suma, por cada idioma activo distinto del castellano,
 * de los platos sin traducir («9 sin traducir» = 6 en francés + 3 en alemán).
 */
export function pendingTranslationCount(dishes: readonly Translatable[], languages: readonly AppLanguage[]): number {
  return targetLanguages(languages).reduce((sum, lang) => sum + languageProgress(dishes, lang).pending.length, 0);
}

/** Porcentaje (0–100) para las barras de progreso; 100 si no hay platos. */
export function progressPercent(progress: { translated: number; total: number }): number {
  if (progress.total === 0) return 100;
  return Math.round((progress.translated / progress.total) * 100);
}

/** «Completo» / «Faltan 6» / «Falta 1». */
export function pendingLabel(pending: number): string {
  if (pending === 0) return "Completo";
  return pending === 1 ? "Falta 1" : `Faltan ${pending}`;
}
