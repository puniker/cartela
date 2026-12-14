"use client";

import { BASE_LANGUAGE, type AppLanguage } from "@cartela/shared/languages";

import { TextAreaField, TextField } from "@/components/forms/fields";
import { getLanguageInfo } from "@/lib/i18n/languages";
import {
  maxLength,
  translationErrorKey,
  type FormTranslations,
  type TranslationField,
} from "@/lib/menu-editor/translations";

export function translationFieldId(idBase: string, lang: AppLanguage, field: TranslationField): string {
  return `${idBase}-${field}-${lang}`;
}

/**
 * Nombre y descripción del plato en un idioma (pestaña de «Nombre y descripción», diseño
 * eVTMn). En castellano el nombre es obligatorio; en el resto se muestra antes el texto en
 * castellano («En castellano») y se recuerda que no hay traducción automática.
 */
export function TranslationFields({
  idBase,
  lang,
  values,
  errors,
  onChange,
}: {
  idBase: string;
  lang: AppLanguage;
  values: FormTranslations;
  errors: Record<string, string>;
  onChange: (lang: AppLanguage, field: TranslationField, value: string) => void;
}) {
  const isBase = lang === BASE_LANGUAGE;
  const langName = getLanguageInfo(lang).spanishName.toLowerCase();
  const base = values[BASE_LANGUAGE];
  const baseText = [base.name.trim(), base.description.trim()].filter(Boolean).join(" · ");

  return (
    <div className="flex flex-col gap-5">
      {!isBase ? (
        <div className="flex flex-col gap-1 rounded-md bg-primary-soft px-3.5 py-3 text-on-primary-soft">
          <span className="text-xs font-bold tracking-[0.4px] uppercase">En castellano</span>
          <p lang="es" className="text-[15px]">
            {baseText || "Escribe primero el nombre en castellano."}
          </p>
        </div>
      ) : null}
      <TextField
        id={translationFieldId(idBase, lang, "name")}
        name={`${lang}-name`}
        label={
          isBase ? (
            <>
              Nombre en castellano<span aria-hidden="true"> *</span>
            </>
          ) : (
            `Nombre en ${langName}`
          )
        }
        value={values[lang].name}
        maxLength={maxLength("name")}
        autoComplete="off"
        lang={lang}
        required={isBase}
        hint={isBase ? undefined : "Sin traducción automática: lo que escribas es lo que verá el cliente."}
        error={errors[translationErrorKey(lang, "name")]}
        onChange={(e) => onChange(lang, "name", e.target.value)}
      />
      <TextAreaField
        id={translationFieldId(idBase, lang, "description")}
        name={`${lang}-description`}
        label={`Descripción en ${langName}`}
        value={values[lang].description}
        maxLength={maxLength("description")}
        rows={3}
        lang={lang}
        placeholder={
          isBase ? "Opcional. Por ejemplo: con cachelos y pimentón de la Vera." : `Escribe la descripción en ${langName}…`
        }
        className="min-h-24 field-sizing-content"
        error={errors[translationErrorKey(lang, "description")]}
        onChange={(e) => onChange(lang, "description", e.target.value)}
      />
    </div>
  );
}
