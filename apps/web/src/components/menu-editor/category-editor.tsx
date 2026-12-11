"use client";

import { BASE_LANGUAGE, type AppLanguage } from "@cartela/shared/languages";
import { Trash2Icon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { createCategoryAction, deleteCategoryAction, updateCategoryAction } from "@/app/panel/carta/actions";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { StatusAlert } from "@/components/common/status-alert";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { categoryToFormValues, validateCategoryForm, type CategoryFormValues } from "@/lib/menu-editor/category-form";
import { categoryName, deleteCategoryDescription } from "@/lib/menu-editor/labels";
import { SAVE_FAILED } from "@/lib/menu-editor/messages";
import { CATEGORY_FIELDS, languagesWithErrors, type TranslationField } from "@/lib/menu-editor/translations";
import type { EditorCategory } from "@/lib/menu-editor/types";

import { ToggleRow } from "./availability-toggle";
import { EditorSection } from "./editor-section";
import { EditorTopBar, SaveBar } from "./editor-top-bar";
import { TranslationFields, translationFieldId } from "./translation-fields";
import { TranslationsSection } from "./translations-section";

const ID = "categoria";

/** Crear o editar una categoría: nombre por idioma (solo idiomas activos) y visibilidad en la carta. */
export function CategoryEditor({
  businessId,
  languages,
  category,
}: {
  businessId: string;
  /** Idiomas activos del negocio (con el castellano). */
  languages: AppLanguage[];
  /** `null` = categoría nueva. */
  category: EditorCategory | null;
}) {
  const router = useRouter();
  const translationLanguages: AppLanguage[] = languages.filter((l) => l !== BASE_LANGUAGE);
  const [baseline, setBaseline] = useState<CategoryFormValues>(() => categoryToFormValues(category));
  const [values, setValues] = useState<CategoryFormValues>(baseline);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [lang, setLang] = useState<AppLanguage>(translationLanguages[0] ?? BASE_LANGUAGE);
  const focusTarget = useRef<string | null>(null);
  const dirty = JSON.stringify(values) !== JSON.stringify(baseline);

  useEffect(() => {
    const id = focusTarget.current;
    if (!id) return;
    focusTarget.current = null;
    document.getElementById(id)?.focus();
  });

  function setTranslation(l: AppLanguage, field: TranslationField, value: string) {
    setValues((v) => ({
      ...v,
      translations: { ...v.translations, [l]: { ...v.translations[l], [field]: value } },
    }));
  }

  function showErrors(fieldErrors: Record<string, string>) {
    setErrors(fieldErrors);
    if (fieldErrors["es.name"]) {
      focusTarget.current = translationFieldId(ID, BASE_LANGUAGE, "name");
      return;
    }
    // Solo se puede enfocar una pestaña visible (idioma activo).
    const first = languagesWithErrors(fieldErrors).find((l) => translationLanguages.includes(l));
    if (first) {
      setLang(first);
      focusTarget.current = translationFieldId(ID, first, "name");
    }
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const parsed = validateCategoryForm(values);
    if (!parsed.ok) {
      setFormError("Revisa los campos marcados.");
      showErrors(parsed.fieldErrors);
      return;
    }
    setErrors({});
    setFormError(null);
    setPending(true);
    try {
      if (category) {
        const result = await updateCategoryAction(businessId, category.id, values);
        if (!result.ok) {
          setFormError(result.error);
          if (result.fieldErrors) showErrors(result.fieldErrors);
          return;
        }
        setBaseline(values);
        router.push(`/panel/carta?aviso=categoria-guardada#categoria-${category.id}`);
      } else {
        const result = await createCategoryAction(businessId, values);
        if (!result.ok) {
          setFormError(result.error);
          if (result.fieldErrors) showErrors(result.fieldErrors);
          return;
        }
        setBaseline(values);
        router.push(`/panel/carta?aviso=categoria-creada#categoria-${result.data.id}`);
      }
    } catch {
      setFormError(SAVE_FAILED);
    } finally {
      setPending(false);
    }
  }

  async function onDelete() {
    if (!category) return;
    try {
      const result = await deleteCategoryAction(businessId, category.id);
      if (result.ok) {
        setBaseline(values);
        router.push("/panel/carta?aviso=categoria-borrada");
      } else {
        setFormError(result.error);
      }
    } catch {
      setFormError(SAVE_FAILED);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <EditorTopBar
        title={category ? "Editar categoría" : "Nueva categoría"}
        description="Agrupa los platos de la carta, por ejemplo «Raciones» o «Bebidas»."
        dirty={dirty && !pending}
      />

      <form noValidate onSubmit={onSubmit} aria-busy={pending || undefined} className="flex flex-col gap-6">
        <EditorSection id={`${ID}-informacion`} title="Información" description="Nombre en castellano y visibilidad en la carta.">
          <TranslationFields
            idBase={ID}
            lang={BASE_LANGUAGE}
            fields={CATEGORY_FIELDS}
            values={values.translations}
            errors={errors}
            onChange={setTranslation}
          />
          <ToggleRow
            checked={values.isVisible}
            onChange={(isVisible) => setValues((v) => ({ ...v, isVisible }))}
            label="Mostrar en la carta"
            description={values.isVisible ? "Se muestra en la carta" : "Oculta: no aparece en la carta"}
          />
        </EditorSection>

        <TranslationsSection
          idBase={ID}
          languages={translationLanguages}
          fields={CATEGORY_FIELDS}
          values={values.translations}
          errors={errors}
          active={lang}
          onActiveChange={setLang}
          onChange={setTranslation}
        />

        {formError ? <StatusAlert tone="error">{formError}</StatusAlert> : null}

        <SaveBar>
          <Button type="submit" size="lg" disabled={pending} aria-busy={pending || undefined} className="w-full md:w-auto">
            {pending ? <Spinner aria-hidden="true" role={undefined} aria-label={undefined} /> : null}
            {pending ? "Guardando…" : category ? "Guardar categoría" : "Crear categoría"}
          </Button>
        </SaveBar>
      </form>

      {category ? (
        <div className="border-t pt-4">
          <ConfirmDialog
            triggerVariant="ghost"
            triggerClassName="-ml-3 text-destructive hover:bg-destructive/10 hover:text-destructive"
            triggerLabel={
              <>
                <Trash2Icon aria-hidden="true" />
                Borrar categoría
              </>
            }
            title={`¿Borrar «${categoryName(category)}»?`}
            description={deleteCategoryDescription(category.dishes.length)}
            confirmLabel="Borrar categoría"
            onConfirm={onDelete}
          />
        </div>
      ) : null}
    </div>
  );
}
