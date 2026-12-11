"use client";

import type { AppLanguage } from "@cartela/shared/languages";

import type { FormTranslations, TranslationField } from "@/lib/menu-editor/translations";

import { EditorSection } from "./editor-section";
import { LanguageTabs } from "./language-tabs";
import { TranslationFields } from "./translation-fields";
import { useTabStatuses } from "./use-translation-tabs";

/**
 * Bloque "Traducciones": una pestaña por cada idioma ACTIVO del negocio distinto del castellano
 * (el castellano va en "Información"). Las traducciones guardadas de idiomas inactivos no se
 * muestran, pero siguen en el estado del formulario y se envían intactas al guardar.
 */
export function TranslationsSection({
  idBase,
  languages,
  fields,
  values,
  errors,
  active,
  onActiveChange,
  onChange,
}: {
  idBase: string;
  /** Idiomas activos sin el castellano, en orden canónico. */
  languages: readonly AppLanguage[];
  fields: readonly TranslationField[];
  values: FormTranslations;
  errors: Record<string, string>;
  active: AppLanguage;
  onActiveChange: (lang: AppLanguage) => void;
  onChange: (lang: AppLanguage, field: TranslationField, value: string) => void;
}) {
  const statuses = useTabStatuses(languages, values, fields, errors);

  if (languages.length === 0) {
    return (
      <EditorSection id={`${idBase}-traducciones`} title="Traducciones">
        <p className="text-sm text-muted-foreground">
          La carta solo está activa en castellano. Cuando el negocio active más idiomas, podrás traducir los textos aquí.
        </p>
      </EditorSection>
    );
  }

  return (
    <EditorSection
      id={`${idBase}-traducciones`}
      title="Traducciones"
      description="Si dejas un idioma vacío, la carta mostrará el texto en castellano."
    >
      <LanguageTabs idBase={idBase} languages={languages} active={active} onChange={onActiveChange} statuses={statuses}>
        {(lang) => (
          <TranslationFields
            idBase={idBase}
            lang={lang}
            fields={fields}
            values={values}
            errors={errors}
            onChange={onChange}
          />
        )}
      </LanguageTabs>
    </EditorSection>
  );
}
