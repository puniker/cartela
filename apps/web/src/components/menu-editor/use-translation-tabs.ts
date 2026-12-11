"use client";

import { BASE_LANGUAGE, type AppLanguage } from "@cartela/shared/languages";
import { useMemo } from "react";

import { getTranslationStatus } from "@/lib/i18n/translations";
import {
  fromFormTranslations,
  languagesWithErrors,
  type FormTranslations,
  type TranslationField,
} from "@/lib/menu-editor/translations";

import type { LanguageTabStatus } from "./language-tabs";

/** Estado de cada pestaña a partir de los valores del formulario y los errores de validación. */
export function useTabStatuses(
  languages: readonly AppLanguage[],
  values: FormTranslations,
  fields: readonly TranslationField[],
  errors: Record<string, string>,
): Record<AppLanguage, LanguageTabStatus> {
  return useMemo(() => {
    const current = fromFormTranslations(values, fields);
    const withErrors = new Set(languagesWithErrors(errors));
    const result = {} as Record<AppLanguage, LanguageTabStatus>;
    for (const lang of languages) {
      if (withErrors.has(lang)) result[lang] = "error";
      else if (lang === BASE_LANGUAGE) result[lang] = current.es?.name ? "complete" : "error";
      else result[lang] = getTranslationStatus(current, lang, fields) === "complete" ? "complete" : "incomplete";
    }
    return result;
  }, [languages, values, fields, errors]);
}
