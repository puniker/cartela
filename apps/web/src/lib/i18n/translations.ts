import { APP_LANGUAGES, BASE_LANGUAGE, type AppLanguage } from "@cartela/shared/languages";

/**
 * Forma del jsonb `translations` de categorías y platos:
 * `{ "es": { "name": "Croquetas", "description": "..." }, "en": { "name": "Croquettes" } }`.
 * `es.name` es obligatorio (CHECK en base de datos).
 */
export type TranslationFields = { name?: string | null; description?: string | null };
export type Translations = Partial<Record<AppLanguage, TranslationFields>>;

function clean(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

/** Normaliza un jsonb desconocido a `Translations` (descarta claves y tipos no válidos). */
export function toTranslations(value: unknown): Translations {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const result: Translations = {};
  for (const lang of APP_LANGUAGES) {
    const entry = (value as Record<string, unknown>)[lang];
    if (entry && typeof entry === "object" && !Array.isArray(entry)) {
      const e = entry as Record<string, unknown>;
      result[lang] = {
        ...(typeof e.name === "string" ? { name: e.name } : {}),
        ...(typeof e.description === "string" ? { description: e.description } : {}),
      };
    }
  }
  return result;
}

/**
 * Texto de un campo en un idioma con fallback a castellano.
 * Devuelve `""` si tampoco existe en castellano (p. ej. descripción opcional).
 */
export function getTranslation(
  translations: Translations | null | undefined,
  lang: AppLanguage,
  field: keyof TranslationFields,
): string {
  const own = clean(translations?.[lang]?.[field]);
  if (own) return own;
  return clean(translations?.[BASE_LANGUAGE]?.[field]);
}

/** Igual que `getTranslation` pero indica si se ha usado el fallback (útil para marcar `lang="es"`). */
export function getTranslationWithSource(
  translations: Translations | null | undefined,
  lang: AppLanguage,
  field: keyof TranslationFields,
): { text: string; lang: AppLanguage; isFallback: boolean } {
  const own = clean(translations?.[lang]?.[field]);
  if (own) return { text: own, lang, isFallback: false };
  return {
    text: clean(translations?.[BASE_LANGUAGE]?.[field]),
    lang: BASE_LANGUAGE,
    isFallback: lang !== BASE_LANGUAGE,
  };
}

export type TranslationStatus = "complete" | "partial" | "missing";

/**
 * Estado de la traducción de un idioma respecto al castellano, para el indicador del panel.
 * Un campo cuenta como "esperado" si tiene texto en castellano.
 */
export function getTranslationStatus(
  translations: Translations | null | undefined,
  lang: AppLanguage,
  fields: readonly (keyof TranslationFields)[] = ["name", "description"],
): TranslationStatus {
  const expected = fields.filter((f) => clean(translations?.[BASE_LANGUAGE]?.[f]) !== "");
  if (expected.length === 0) return "complete";
  const filled = expected.filter((f) => clean(translations?.[lang]?.[f]) !== "");
  if (filled.length === expected.length) return "complete";
  return filled.length === 0 ? "missing" : "partial";
}

/** Idiomas (de la lista dada) cuya traducción no está completa. */
export function getIncompleteLanguages(
  translations: Translations | null | undefined,
  langs: readonly AppLanguage[],
  fields?: readonly (keyof TranslationFields)[],
): AppLanguage[] {
  return langs.filter(
    (lang) => lang !== BASE_LANGUAGE && getTranslationStatus(translations, lang, fields) !== "complete",
  );
}

/*
 * Punto de extensión (fuera de alcance en la iteración 1): traducción automática.
 * Si se implementa, debe rellenar SOLO los idiomas vacíos, marcar el resultado como
 * pendiente de revisión y no aplicarse nunca a los textos de alérgenos.
 *
 * export type AutoTranslate = (
 *   source: TranslationFields,
 *   target: AppLanguage,
 * ) => Promise<TranslationFields>;
 */
