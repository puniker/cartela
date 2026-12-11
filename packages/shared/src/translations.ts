import { APP_LANGUAGES, BASE_LANGUAGE, type AppLanguage } from "./languages";

/**
 * Traducciones de categorías y platos:
 * `{ "es": { "name": "Croquetas", "description": null }, "en": { "name": "Croquettes" } }`.
 * Los textos se guardan tal cual llegan (el recorte lo hace quien edita).
 */
export type Translations<F extends string> = Partial<Record<AppLanguage, Partial<Record<F, string | null>>>>;

export const CATEGORY_TRANSLATION_FIELDS = ["name"] as const;
export const DISH_TRANSLATION_FIELDS = ["name", "description"] as const;

export type CategoryTranslationField = (typeof CATEGORY_TRANSLATION_FIELDS)[number];
export type DishTranslationField = (typeof DISH_TRANSLATION_FIELDS)[number];

export type CategoryTranslations = Translations<CategoryTranslationField>;
export type DishTranslations = Translations<DishTranslationField>;

export const TRANSLATION_NAME_MAX_LENGTH = 150;
export const TRANSLATION_DESCRIPTION_MAX_LENGTH = 1000;

/** Longitud en caracteres (code points), igual que `char_length` de Postgres. */
function charLength(value: string): number {
  return [...value].length;
}

function maxLengthFor(field: string): number {
  return field === "description" ? TRANSLATION_DESCRIPTION_MAX_LENGTH : TRANSLATION_NAME_MAX_LENGTH;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Port de `private.is_valid_translations(jsonb, text[])`:
 * - objeto cuyas claves son idiomas de la app y cuyos valores son objetos;
 * - campos ⊂ `fields`, cada uno `string` o `null`;
 * - `name` ≤ 150 caracteres y `description` ≤ 1000;
 * - `es.name` obligatorio y no vacío tras recortar espacios.
 */
export function isValidTranslations<F extends string>(
  value: unknown,
  fields: readonly F[],
): value is Translations<F> {
  if (!isPlainObject(value)) return false;

  for (const [lang, entry] of Object.entries(value)) {
    if (!(APP_LANGUAGES as readonly string[]).includes(lang)) return false;
    if (!isPlainObject(entry)) return false;

    for (const [field, text] of Object.entries(entry)) {
      if (!(fields as readonly string[]).includes(field)) return false;
      if (text === null) continue;
      if (typeof text !== "string") return false;
      if (charLength(text) > maxLengthFor(field)) return false;
    }
  }

  const baseName = (value[BASE_LANGUAGE] as Record<string, unknown> | undefined)?.name;
  return typeof baseName === "string" && baseName.trim() !== "";
}

/**
 * Solo las traducciones de los idiomas indicados (`{}` si no queda ninguno).
 * Equivale a `private.filter_translations`: la carta pública solo publica los idiomas activos.
 */
export function filterTranslations<F extends string>(
  translations: Translations<F>,
  languages: readonly AppLanguage[],
): Translations<F> {
  const result: Translations<F> = {};
  for (const lang of languages) {
    const entry = translations[lang];
    if (entry !== undefined) result[lang] = entry;
  }
  return result;
}
