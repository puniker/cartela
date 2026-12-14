"use client";

import { BASE_LANGUAGE, type AppLanguage } from "@cartela/shared/languages";
import { Trash2Icon } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { createCategoryAction, deleteCategoryAction, updateCategoryAction } from "@/app/panel/carta/actions";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { StatusAlert } from "@/components/common/status-alert";
import { useReturnFocus } from "@/components/common/use-return-focus";
import { TextField } from "@/components/forms/fields";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { getLanguageInfo } from "@/lib/i18n/languages";
import { categoryToFormValues, validateCategoryForm, type CategoryFormValues } from "@/lib/menu-editor/category-form";
import { categoryName, deleteCategoryDescription } from "@/lib/menu-editor/labels";
import { SAVE_FAILED } from "@/lib/menu-editor/messages";
import {
  CATEGORY_FIELDS,
  languagesWithErrors,
  maxLength,
  textTabStatus,
  translationErrorKey,
} from "@/lib/menu-editor/translations";
import type { EditorCategory } from "@/lib/menu-editor/types";

import { LanguageTabs } from "./language-tabs";

/**
 * «Editar categoría» / «Nueva categoría» (diálogo, diseño Ir1Qw): el nombre en cada idioma
 * activo con pestañas (castellano obligatorio) y, al editar, «Eliminar» con confirmación.
 * La visibilidad se cambia desde el menú de la categoría.
 */
export function CategoryDialog({
  businessId,
  languages,
  category,
  open,
  onOpenChange,
  onSaved,
  onDeleted,
}: {
  businessId: string;
  languages: AppLanguage[];
  /** `null` = nueva categoría. */
  category: EditorCategory | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Tras crear o guardar (con el id de la categoría). */
  onSaved?: (id: string) => void;
  onDeleted?: () => void;
}) {
  // Se abre desde varios botones («Nueva categoría» de la lista o de las pastillas, «Editar»):
  // al cerrar, el foco vuelve al que se pulsó.
  const returnFocus = useReturnFocus(open);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[560px]" onCloseAutoFocus={returnFocus}>
        {open ? (
          <CategoryForm
            // Se reinicia al abrir otra categoría.
            key={category?.id ?? "nueva"}
            businessId={businessId}
            languages={languages}
            category={category}
            onClose={() => onOpenChange(false)}
            onSaved={onSaved}
            onDeleted={onDeleted}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function CategoryForm({
  businessId,
  languages,
  category,
  onClose,
  onSaved,
  onDeleted,
}: {
  businessId: string;
  languages: AppLanguage[];
  category: EditorCategory | null;
  onClose: () => void;
  onSaved?: (id: string) => void;
  onDeleted?: () => void;
}) {
  const [values, setValues] = useState<CategoryFormValues>(() => categoryToFormValues(category));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [lang, setLang] = useState<AppLanguage>(BASE_LANGUAGE);

  const statuses = Object.fromEntries(
    languages.map((l) => [l, textTabStatus(values.translations, l, CATEGORY_FIELDS, errors)]),
  ) as Record<AppLanguage, ReturnType<typeof textTabStatus>>;

  function setName(l: AppLanguage, name: string) {
    setValues((v) => ({ ...v, translations: { ...v.translations, [l]: { ...v.translations[l], name } } }));
  }

  function showErrors(fieldErrors: Record<string, string>) {
    setErrors(fieldErrors);
    const first = fieldErrors[translationErrorKey(BASE_LANGUAGE, "name")]
      ? BASE_LANGUAGE
      : languagesWithErrors(fieldErrors).find((l) => languages.includes(l));
    if (first) {
      setLang(first);
      requestAnimationFrame(() => document.getElementById(fieldId(first))?.focus());
    }
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const parsed = validateCategoryForm(values);
    if (!parsed.ok) {
      showErrors(parsed.fieldErrors);
      return;
    }
    setErrors({});
    setFormError(null);
    setPending(true);
    try {
      const result = category
        ? await updateCategoryAction(businessId, category.id, values)
        : await createCategoryAction(businessId, values);
      if (!result.ok) {
        setFormError(result.error);
        if (result.fieldErrors) showErrors(result.fieldErrors);
        return;
      }
      const id = category ? category.id : (result.data as { id: string }).id;
      toast.success(category ? "Categoría guardada." : "Categoría creada. Ya puedes añadirle platos.");
      onSaved?.(id);
      onClose();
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
      if (!result.ok) {
        setFormError(result.error);
        return;
      }
      toast.success(`Categoría «${categoryName(category)}» borrada.`);
      onDeleted?.();
      onClose();
    } catch {
      setFormError(SAVE_FAILED);
    }
  }

  const baseName = values.translations[BASE_LANGUAGE].name.trim();

  return (
    <form noValidate onSubmit={onSubmit} aria-busy={pending || undefined} className="flex flex-col gap-5">
      <DialogHeader className="pr-10 text-left">
        <DialogTitle>{category ? "Editar categoría" : "Nueva categoría"}</DialogTitle>
        <DialogDescription className={category ? "sr-only" : undefined}>
          Agrupa los platos de la carta, por ejemplo «Raciones» o «Bebidas».
        </DialogDescription>
      </DialogHeader>

      <LanguageTabs languages={languages} active={lang} onChange={setLang} statuses={statuses} label="Idioma del nombre">
        {(l) => {
          const isBase = l === BASE_LANGUAGE;
          const langName = getLanguageInfo(l).spanishName.toLowerCase();
          return (
            <TextField
              id={fieldId(l)}
              name={`${l}-name`}
              label={isBase ? "Nombre en castellano" : `Nombre en ${langName}`}
              lang={l}
              autoComplete="off"
              required={isBase}
              maxLength={maxLength("name")}
              value={values.translations[l].name}
              placeholder={isBase ? "Por ejemplo: Raciones" : undefined}
              hint={
                isBase ? undefined : baseName ? (
                  <>
                    En castellano: <span lang="es">{baseName}</span>. Si lo dejas vacío, la carta lo muestra en castellano.
                  </>
                ) : (
                  "Escribe primero el nombre en castellano."
                )
              }
              error={errors[translationErrorKey(l, "name")]}
              onChange={(e) => setName(l, e.target.value)}
            />
          );
        }}
      </LanguageTabs>

      {formError ? <StatusAlert tone="error">{formError}</StatusAlert> : null}

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center">
        {category ? (
          <ConfirmDialog
            triggerVariant="ghost"
            triggerClassName="text-destructive hover:bg-destructive-soft hover:text-destructive sm:-ml-3"
            triggerLabel={
              <>
                <Trash2Icon aria-hidden="true" />
                Eliminar<span className="sr-only"> la categoría</span>
              </>
            }
            title={`¿Borrar «${categoryName(category)}»?`}
            description={deleteCategoryDescription(category.dishes.length)}
            confirmLabel="Borrar categoría"
            onConfirm={onDelete}
          />
        ) : null}
        <div className="flex flex-col-reverse gap-3 sm:ml-auto sm:flex-row">
          <DialogClose asChild>
            <Button type="button" variant="secondary">
              Cancelar
            </Button>
          </DialogClose>
          <Button type="submit" disabled={pending} aria-busy={pending || undefined}>
            {pending ? <Spinner aria-hidden="true" role={undefined} aria-label={undefined} /> : null}
            {pending ? "Guardando…" : category ? "Guardar" : "Crear categoría"}
          </Button>
        </div>
      </div>
    </form>
  );
}

function fieldId(lang: AppLanguage): string {
  return `categoria-nombre-${lang}`;
}
