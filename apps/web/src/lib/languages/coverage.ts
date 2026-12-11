import { BASE_LANGUAGE, type AppLanguage } from "@cartela/shared/languages";

import { toTranslations, type Translations } from "@/lib/i18n/translations";

/** Un elemento traducible tal y como llega de la API (`translations` sin validar). */
export type TranslatableRow = { translations: unknown };

export type CoverageCount = { translated: number; total: number };

export type LanguageCoverage = {
  dishes: CoverageCount;
  categories: CoverageCount;
  /** `true` si todos los platos y categorías tienen la traducción completa. */
  complete: boolean;
};

export type TranslationCoverage = Partial<Record<AppLanguage, LanguageCoverage>>;

function filled(value: string | null | undefined): boolean {
  return typeof value === "string" && value.trim() !== "";
}

/**
 * Una traducción está completa si tiene `name` y, cuando el castellano tiene descripción,
 * también `description`. El castellano (idioma base) siempre cuenta como completo.
 */
export function isTranslationComplete(translations: Translations, lang: AppLanguage): boolean {
  if (lang === BASE_LANGUAGE) return true;
  const own = translations[lang];
  if (!filled(own?.name)) return false;
  return !filled(translations[BASE_LANGUAGE]?.description) || filled(own?.description);
}

function count(rows: readonly TranslatableRow[], normalized: Translations[], lang: AppLanguage): CoverageCount {
  return {
    translated: normalized.filter((t) => isTranslationComplete(t, lang)).length,
    total: rows.length,
  };
}

/**
 * Cobertura de traducción de la carta por idioma (función pura).
 * Devuelve una entrada por cada idioma de `enabledLanguages` distinto del castellano.
 */
export function computeTranslationCoverage(
  items: { categories: readonly TranslatableRow[]; dishes: readonly TranslatableRow[] },
  enabledLanguages: readonly AppLanguage[],
): TranslationCoverage {
  const categories = items.categories.map((row) => toTranslations(row.translations));
  const dishes = items.dishes.map((row) => toTranslations(row.translations));
  const result: TranslationCoverage = {};

  for (const lang of enabledLanguages) {
    if (lang === BASE_LANGUAGE || result[lang]) continue;
    const dishCount = count(items.dishes, dishes, lang);
    const categoryCount = count(items.categories, categories, lang);
    result[lang] = {
      dishes: dishCount,
      categories: categoryCount,
      complete: dishCount.translated === dishCount.total && categoryCount.translated === categoryCount.total,
    };
  }
  return result;
}
