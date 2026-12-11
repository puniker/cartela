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

function Counter({ value, field }: { value: string; field: TranslationField }) {
  const max = maxLength(field);
  return (
    <span className="tabular-nums">
      {value.length}/{max}
    </span>
  );
}

/**
 * Campos traducibles de un idioma (el castellano en la tarjeta "Información"; el resto dentro
 * de su pestaña). En idiomas distintos del castellano muestra el texto base como ayuda y
 * explica el fallback de la carta.
 */
export function TranslationFields({
  idBase,
  lang,
  fields,
  values,
  errors,
  onChange,
  nameLabel = "Nombre",
}: {
  idBase: string;
  lang: AppLanguage;
  fields: readonly TranslationField[];
  values: FormTranslations;
  errors: Record<string, string>;
  onChange: (lang: AppLanguage, field: TranslationField, value: string) => void;
  nameLabel?: string;
}) {
  const isBase = lang === BASE_LANGUAGE;
  const langName = getLanguageInfo(lang).spanishName.toLowerCase();
  const base = values[BASE_LANGUAGE];

  function hint(field: TranslationField) {
    const own = values[lang][field];
    const counter = <Counter value={own} field={field} />;
    if (isBase) {
      return field === "description" ? (
        <>Recomendado: hasta 160 caracteres. {counter}</>
      ) : (
        counter
      );
    }
    const baseText = base[field].trim();
    return (
      <>
        {baseText ? (
          <>
            En castellano: <span lang="es">{baseText}</span>.{" "}
          </>
        ) : null}
        {own.trim() ? null : "Si lo dejas vacío, la carta mostrará el texto en castellano. "}
        {counter}
      </>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {fields.includes("name") ? (
        <TextField
          id={translationFieldId(idBase, lang, "name")}
          name={`${lang}-name`}
          label={isBase ? `${nameLabel} (obligatorio)` : `${nameLabel} en ${langName}`}
          value={values[lang].name}
          maxLength={maxLength("name")}
          autoComplete="off"
          lang={lang}
          required={isBase}
          hint={hint("name")}
          error={errors[translationErrorKey(lang, "name")]}
          onChange={(e) => onChange(lang, "name", e.target.value)}
        />
      ) : null}
      {fields.includes("description") ? (
        <TextAreaField
          id={translationFieldId(idBase, lang, "description")}
          name={`${lang}-description`}
          label={isBase ? "Descripción" : `Descripción en ${langName}`}
          optional={isBase}
          value={values[lang].description}
          maxLength={maxLength("description")}
          rows={3}
          lang={lang}
          className="min-h-24 field-sizing-content"
          hint={hint("description")}
          error={errors[translationErrorKey(lang, "description")]}
          onChange={(e) => onChange(lang, "description", e.target.value)}
        />
      ) : null}
    </div>
  );
}
