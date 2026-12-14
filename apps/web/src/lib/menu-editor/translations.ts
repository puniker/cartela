import { APP_LANGUAGES, BASE_LANGUAGE, type AppLanguage } from "@cartela/shared/languages";

import {
  getIncompleteLanguages,
  type TranslationFields,
  type Translations,
} from "@/lib/i18n/translations";

/**
 * Mapeo entre el jsonb `translations` y el estado de los formularios del editor.
 * Límites del contrato (§2.9): name ≤ 150, description ≤ 1000. `es.name` obligatorio.
 */
export const NAME_MAX = 150;
export const DESCRIPTION_MAX = 1000;

export type TranslationField = keyof TranslationFields;

/** Campos traducibles de cada entidad (el CHECK de categorías solo admite `name`). */
export const CATEGORY_FIELDS = ["name"] as const satisfies readonly TranslationField[];
export const DISH_FIELDS = ["name", "description"] as const satisfies readonly TranslationField[];

/** Estado del formulario: siempre los 8 idiomas y todos los campos como string. */
export type FormTranslations = Record<AppLanguage, Record<TranslationField, string>>;

const MAX: Record<TranslationField, number> = { name: NAME_MAX, description: DESCRIPTION_MAX };

export function maxLength(field: TranslationField): number {
  return MAX[field];
}

/** jsonb → estado del formulario (rellena con "" lo que falte). */
export function toFormTranslations(translations: Translations | null | undefined): FormTranslations {
  const result = {} as FormTranslations;
  for (const lang of APP_LANGUAGES) {
    const entry = translations?.[lang];
    result[lang] = {
      name: typeof entry?.name === "string" ? entry.name : "",
      description: typeof entry?.description === "string" ? entry.description : "",
    };
  }
  return result;
}

/**
 * Estado del formulario → jsonb para guardar. Recorta espacios, descarta campos vacíos y
 * campos no admitidos por la entidad, y omite idiomas sin ningún texto.
 */
export function fromFormTranslations(
  form: Partial<Record<AppLanguage, Partial<Record<TranslationField, unknown>>>> | null | undefined,
  fields: readonly TranslationField[],
): Translations {
  const result: Translations = {};
  for (const lang of APP_LANGUAGES) {
    const entry = form?.[lang];
    if (!entry || typeof entry !== "object") continue;
    const cleaned: TranslationFields = {};
    for (const field of fields) {
      const value = entry[field];
      const text = typeof value === "string" ? value.trim() : "";
      if (text) cleaned[field] = text;
    }
    if (Object.keys(cleaned).length > 0) result[lang] = cleaned;
  }
  return result;
}

/** Normaliza un valor desconocido (p. ej. recibido en una server action) a `FormTranslations`. */
export function normalizeFormTranslations(raw: unknown): FormTranslations {
  const source = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const result = {} as FormTranslations;
  for (const lang of APP_LANGUAGES) {
    const entry = source[lang];
    const e = entry && typeof entry === "object" && !Array.isArray(entry) ? (entry as Record<string, unknown>) : {};
    result[lang] = {
      name: typeof e.name === "string" ? e.name : "",
      description: typeof e.description === "string" ? e.description : "",
    };
  }
  return result;
}

/** Clave de error de un campo traducible: "es.name", "en.description"... */
export function translationErrorKey(lang: AppLanguage, field: TranslationField): string {
  return `${lang}.${field}`;
}

/** Valida longitudes y el nombre obligatorio en castellano. Devuelve errores por clave `lang.field`. */
export function validateTranslations(
  form: FormTranslations,
  fields: readonly TranslationField[],
): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!form[BASE_LANGUAGE].name.trim()) {
    errors[translationErrorKey(BASE_LANGUAGE, "name")] = "Escribe el nombre en castellano.";
  }
  for (const lang of APP_LANGUAGES) {
    for (const field of fields) {
      const length = form[lang][field].trim().length;
      if (length > MAX[field]) {
        errors[translationErrorKey(lang, field)] = `Máximo ${MAX[field]} caracteres (ahora ${length}).`;
      }
    }
  }
  return errors;
}

/** Idiomas con algún error de validación (para marcar la pestaña). */
export function languagesWithErrors(errors: Record<string, string>): AppLanguage[] {
  return APP_LANGUAGES.filter((lang) => Object.keys(errors).some((key) => key.startsWith(`${lang}.`)));
}

export type TranslationSummary = {
  /** Idiomas (de los mostrados) con la traducción completa, incluido el castellano si tiene nombre. */
  complete: number;
  total: number;
  /** Idiomas distintos del castellano con traducción incompleta. */
  incomplete: AppLanguage[];
  /** Falta el nombre en castellano (no se puede guardar). */
  missingBase: boolean;
};

/** Resumen "Traducido a 5 de 8 idiomas" para un conjunto de traducciones. */
export function summarizeTranslations(
  translations: Translations | null | undefined,
  languages: readonly AppLanguage[],
  fields: readonly TranslationField[],
): TranslationSummary {
  const missingBase = !(translations?.[BASE_LANGUAGE]?.name ?? "").trim();
  const incomplete = getIncompleteLanguages(translations, languages, fields);
  const total = languages.length;
  const complete = total - incomplete.length - (missingBase && languages.includes(BASE_LANGUAGE) ? 1 : 0);
  return { complete, total, incomplete, missingBase };
}

/** Texto para el badge de la fila: "Falta 1 idioma" / "Faltan 3 idiomas". */
export function missingLanguagesLabel(count: number): string {
  return count === 1 ? "Falta 1 idioma" : `Faltan ${count} idiomas`;
}

/** Punto de estado de una pestaña de idioma del editor (gris, verde, ámbar o rojo). */
export type TextTabStatus = "empty" | "complete" | "incomplete" | "error";

/**
 * Estado de una pestaña de idioma a partir de los valores del formulario y los errores:
 * - error: algún campo de ese idioma tiene error de validación;
 * - castellano: completo con nombre; vacío sin él;
 * - otros idiomas: completo si tienen todo lo que tiene el castellano; vacío si aún no hay nombre
 *   en castellano (nada que traducir); incompleto en el resto de casos.
 */
export function textTabStatus(
  values: FormTranslations,
  lang: AppLanguage,
  fields: readonly TranslationField[],
  errors: Record<string, string>,
): TextTabStatus {
  if (Object.keys(errors).some((key) => key.startsWith(`${lang}.`))) return "error";
  const baseName = values[BASE_LANGUAGE].name.trim();
  if (lang === BASE_LANGUAGE) return baseName ? "complete" : "empty";
  if (!baseName) return "empty";
  const current = fromFormTranslations(values, fields);
  return getIncompleteLanguages(current, [lang], fields).length === 0 ? "complete" : "incomplete";
}
