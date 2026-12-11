import { z } from "zod";

import { ALLERGEN_CODES, normalizeAllergenCodes } from "../allergens";
import { APP_LANGUAGES, BASE_LANGUAGE, normalizeEnabledLanguages } from "../languages";
import { normalizeSlug, slugError } from "../slug";
import {
  CATEGORY_TRANSLATION_FIELDS,
  DISH_TRANSLATION_FIELDS,
  isValidTranslations,
  type Translations,
} from "../translations";

/**
 * Esquemas zod de los campos de dominio. Las reglas viven en los módulos puros
 * (`languages`, `allergens`, `slug`, `translations`); aquí solo se envuelven en zod con el
 * `ErrorCode` como mensaje (ver `issuesToApiError`).
 */

export const appLanguageSchema = z.enum(APP_LANGUAGES, { error: "invalid_languages" });

/**
 * Lista de idiomas activos recibida del cliente: solo idiomas válidos, con `es`.
 * Sale normalizada (sin duplicados y en orden canónico). Que `default_language` esté
 * entre los activos se comprueba en el caso de uso (depende del estado actual).
 */
export const enabledLanguagesSchema = z
  .array(appLanguageSchema, { error: "invalid_languages" })
  .transform(normalizeEnabledLanguages)
  .refine((languages) => languages.includes(BASE_LANGUAGE), { error: "invalid_languages" });

export const allergenCodeSchema = z.enum(ALLERGEN_CODES, { error: "invalid_allergen" });

/** Conjunto de alérgenos de un plato: sale sin duplicados y en orden oficial. */
export const allergenCodesSchema = z
  .array(allergenCodeSchema, { error: "invalid_allergen" })
  .transform(normalizeAllergenCodes);

/** Slug recibido del cliente: se normaliza y se valida formato y reservados. */
export const slugSchema = z
  .string({ error: "slug_invalid" })
  .transform(normalizeSlug)
  .superRefine((slug, ctx) => {
    const error = slugError(slug);
    if (error) ctx.addIssue({ code: "custom", message: error });
  });

function translationsSchema<F extends string>(fields: readonly F[]) {
  return z.custom<Translations<F>>((value) => isValidTranslations(value, fields), {
    error: "translations_invalid",
  });
}

export const categoryTranslationsSchema = translationsSchema(CATEGORY_TRANSLATION_FIELDS);
export const dishTranslationsSchema = translationsSchema(DISH_TRANSLATION_FIELDS);
