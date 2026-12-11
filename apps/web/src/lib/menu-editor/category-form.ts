import type { Translations } from "@/lib/i18n/translations";

import {
  CATEGORY_FIELDS,
  fromFormTranslations,
  normalizeFormTranslations,
  toFormTranslations,
  validateTranslations,
  type FormTranslations,
} from "./translations";

export type CategoryFormValues = { translations: FormTranslations; isVisible: boolean };

export type CategoryInput = { translations: Translations; isVisible: boolean };

export type CategoryFormResult =
  | { ok: true; data: CategoryInput }
  | { ok: false; fieldErrors: Record<string, string> };

export function categoryToFormValues(
  category: { translations: Translations; isVisible: boolean } | null,
): CategoryFormValues {
  return {
    translations: toFormTranslations(category?.translations ?? {}),
    isVisible: category?.isVisible ?? true,
  };
}

export function normalizeCategoryFormValues(raw: unknown): CategoryFormValues {
  const r = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  return { translations: normalizeFormTranslations(r.translations), isVisible: r.isVisible !== false };
}

/** Solo `name` es traducible en categorías (el CHECK de la tabla rechaza otros campos). */
export function validateCategoryForm(values: CategoryFormValues): CategoryFormResult {
  const fieldErrors = validateTranslations(values.translations, CATEGORY_FIELDS);
  if (Object.keys(fieldErrors).length > 0) return { ok: false, fieldErrors };
  return {
    ok: true,
    data: {
      translations: fromFormTranslations(values.translations, CATEGORY_FIELDS),
      isVisible: values.isVisible,
    },
  };
}
