"use client";

import { BASE_LANGUAGE, type AppLanguage } from "@cartela/shared/languages";
import { Trash2Icon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";

import {
  createDishAction,
  deleteDishAction,
  setDishImageAction,
  updateDishAction,
} from "@/app/panel/carta/actions";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { StatusAlert } from "@/components/common/status-alert";
import { SelectField } from "@/components/forms/fields";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { dishToFormValues, firstErrorKey, validateDishForm, type DishFormValues } from "@/lib/menu-editor/dish-form";
import { dishName } from "@/lib/menu-editor/labels";
import { SAVE_FAILED } from "@/lib/menu-editor/messages";
import { DISH_FIELDS, type TranslationField } from "@/lib/menu-editor/translations";
import type { AllergenOption, EditorDish } from "@/lib/menu-editor/types";
import { uploadImage, type UploadResult } from "@/lib/api/upload";

import { AllergenSelector } from "./allergen-selector";
import { ToggleRow } from "./availability-toggle";
import { DishPhotoField, type PhotoChange } from "./dish-photo-field";
import { EditorSection } from "./editor-section";
import { EditorTopBar, SaveBar } from "./editor-top-bar";
import { PriceField } from "./price-field";
import { TranslationFields, translationFieldId } from "./translation-fields";
import { TranslationsSection } from "./translations-section";

const ID = "plato";

export type DishEditorProps = {
  businessId: string;
  languages: AppLanguage[];
  categories: { id: string; name: string }[];
  allergens: AllergenOption[];
  /** `null` = plato nuevo. */
  dish: EditorDish | null;
  /** Categoría inicial de un plato nuevo. */
  initialCategoryId: string;
  currentImageUrl: string | null;
};

function fieldDomId(key: string): string | null {
  const [lang, field] = key.split(".") as [AppLanguage, TranslationField | undefined];
  if (field) return translationFieldId(ID, lang, field);
  if (key === "price") return `${ID}-precio`;
  if (key === "categoryId") return `${ID}-categoria`;
  if (key === "allergens") return `${ID}-alergenos`;
  return null;
}

/**
 * Editor de plato (§8.5), en bloques: Información (nombre y descripción en castellano,
 * categoría y disponibilidad) → Precio → Foto → Alérgenos → Traducciones (solo idiomas
 * activos). Guardar en la barra inferior. La foto se sube desde el cliente con un ticket de
 * la API (`dish-images/{business_id}/{dish_id}/...`) DESPUÉS de crear el plato y la ruta se
 * guarda con una server action (la API borra la anterior; la acción revalida la carta).
 */
export function DishEditor({
  businessId,
  languages,
  categories,
  allergens,
  dish,
  initialCategoryId,
  currentImageUrl,
}: DishEditorProps) {
  const router = useRouter();
  const [savedId, setSavedId] = useState<string | null>(dish?.id ?? null);
  const [baseline, setBaseline] = useState<DishFormValues>(() => dishToFormValues(dish, initialCategoryId));
  const [values, setValues] = useState<DishFormValues>(baseline);
  const [photo, setPhoto] = useState<PhotoChange>({ kind: "keep" });
  const [imageUrl, setImageUrl] = useState<string | null>(currentImageUrl);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const translationLanguages: AppLanguage[] = languages.filter((l) => l !== BASE_LANGUAGE);
  const [lang, setLang] = useState<AppLanguage>(translationLanguages[0] ?? BASE_LANGUAGE);
  const focusTarget = useRef<string | null>(null);

  const dirty = JSON.stringify(values) !== JSON.stringify(baseline) || photo.kind !== "keep";

  useEffect(() => {
    const id = focusTarget.current;
    if (!id) return;
    focusTarget.current = null;
    document.getElementById(id)?.focus();
  });

  function update(patch: Partial<DishFormValues>) {
    setValues((v) => ({ ...v, ...patch }));
  }

  function setTranslation(l: AppLanguage, field: TranslationField, value: string) {
    setValues((v) => ({
      ...v,
      translations: { ...v.translations, [l]: { ...v.translations[l], [field]: value } },
    }));
  }

  function showErrors(fieldErrors: Record<string, string>) {
    setErrors(fieldErrors);
    // Solo se puede enfocar un campo visible: el castellano o una pestaña de idioma activo.
    const visible = Object.keys(fieldErrors).filter((k) => {
      const [maybeLang, field] = k.split(".");
      return !field || maybeLang === BASE_LANGUAGE || translationLanguages.includes(maybeLang as AppLanguage);
    });
    const key = firstErrorKey(Object.fromEntries(visible.map((k) => [k, fieldErrors[k]!])));
    if (!key) return;
    const [maybeLang, field] = key.split(".");
    if (field && maybeLang !== BASE_LANGUAGE) setLang(maybeLang as AppLanguage);
    focusTarget.current = fieldDomId(key);
  }

  function uploadPhoto(dishId: string, file: File): Promise<UploadResult> {
    return uploadImage({ businessId, kind: "dish_image", dishId }, file);
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const parsed = validateDishForm(values);
    if (!parsed.ok) {
      setFormError("Revisa los campos marcados.");
      showErrors(parsed.fieldErrors);
      return;
    }
    setErrors({});
    setFormError(null);
    setPending(true);
    try {
      if (!savedId) {
        const created = await createDishAction(businessId, values);
        if (!created.ok) {
          setFormError(created.error);
          if (created.fieldErrors) showErrors(created.fieldErrors);
          return;
        }
        const id = created.data.id;
        setSavedId(id);
        setBaseline(values);
        // Volver a guardar edita en lugar de duplicar (`savedId`). La URL solo cambia cuando la
        // foto ya está asignada (o ha fallado): cambiarla antes daba por terminado el guardado
        // mientras la subida seguía en curso.
        if (photo.kind === "new") {
          const uploaded = await uploadPhoto(id, photo.file);
          const saved = uploaded.ok ? await setDishImageAction(businessId, id, uploaded.path) : uploaded;
          if (!saved.ok) {
            // La URL pasa a la del plato: recargar edita en lugar de duplicar.
            window.history.replaceState(null, "", `/panel/carta/platos/${id}`);
            setFormError(`El plato se ha guardado, pero la foto no: ${saved.error} Pulsa «Guardar plato» para intentarlo otra vez.`);
            return;
          }
        }
        router.push(`/panel/carta?aviso=plato-creado#plato-${id}`);
        return;
      }

      let imagePath: string | null | undefined;
      if (photo.kind === "new") {
        const uploaded = await uploadPhoto(savedId, photo.file);
        if (!uploaded.ok) {
          setFormError(uploaded.error);
          return;
        }
        imagePath = uploaded.path;
      } else if (photo.kind === "remove") {
        imagePath = null;
      }
      const result = await updateDishAction(businessId, savedId, values, imagePath);
      if (!result.ok) {
        setFormError(result.error);
        if (result.fieldErrors) showErrors(result.fieldErrors);
        return;
      }
      setBaseline(values);
      setPhoto({ kind: "keep" });
      if (imagePath === null) setImageUrl(null);
      router.push(`/panel/carta?aviso=plato-guardado#plato-${savedId}`);
    } catch {
      setFormError(SAVE_FAILED);
    } finally {
      setPending(false);
    }
  }

  async function onDelete() {
    if (!savedId) return;
    try {
      const result = await deleteDishAction(businessId, savedId);
      if (result.ok) {
        setBaseline(values);
        router.push("/panel/carta?aviso=plato-borrado");
      } else {
        setFormError(result.error);
      }
    } catch {
      setFormError(SAVE_FAILED);
    }
  }

  const name = values.translations.es.name.trim() || (dish ? dishName(dish) : "");

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <EditorTopBar
        title={savedId ? "Editar plato" : "Nuevo plato"}
        description={savedId && name ? name : "Los cambios se ven en la carta en cuanto guardas."}
        dirty={dirty && !pending}
      />

      <form noValidate onSubmit={onSubmit} aria-busy={pending || undefined} className="flex flex-col gap-6">
        <EditorSection id={`${ID}-informacion`} title="Información" description="Nombre y descripción en castellano, categoría y disponibilidad.">
          <TranslationFields
            idBase={ID}
            lang={BASE_LANGUAGE}
            fields={DISH_FIELDS}
            values={values.translations}
            errors={errors}
            onChange={setTranslation}
          />
          <SelectField
            id={`${ID}-categoria`}
            name="categoryId"
            label="Categoría"
            value={values.categoryId}
            error={errors.categoryId}
            onChange={(e) => update({ categoryId: e.target.value })}
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </SelectField>
          <ToggleRow
            checked={values.isAvailable}
            onChange={(isAvailable) => update({ isAvailable })}
            label="Disponible en la carta"
            description={values.isAvailable ? "Se muestra en la carta" : "Agotado: no aparece en la carta"}
          />
        </EditorSection>

        <EditorSection id={`${ID}-bloque-precio`} title="Precio">
          <PriceField
            id={`${ID}-precio`}
            value={values.price}
            marketPrice={values.marketPrice}
            onValueChange={(price) => update({ price })}
            onMarketPriceChange={(marketPrice) => update({ marketPrice })}
            error={errors.price}
          />
        </EditorSection>

        <EditorSection id={`${ID}-bloque-foto`} title="Foto" description="Opcional. Se ve en la carta junto al plato.">
          <DishPhotoField currentUrl={imageUrl} change={photo} onChange={setPhoto} />
        </EditorSection>

        <EditorSection id={`${ID}-bloque-alergenos`} title="Alérgenos">
          <AllergenSelector
            id={`${ID}-alergenos`}
            options={allergens}
            selected={values.allergens}
            onChange={(codes) => update({ allergens: codes })}
            error={errors.allergens}
          />
        </EditorSection>

        <TranslationsSection
          idBase={ID}
          languages={translationLanguages}
          fields={DISH_FIELDS}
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
            {pending ? "Guardando…" : "Guardar plato"}
          </Button>
        </SaveBar>
      </form>

      {savedId ? (
        <div className="border-t pt-4">
          <ConfirmDialog
            triggerVariant="ghost"
            triggerClassName="-ml-3 text-destructive hover:bg-destructive/10 hover:text-destructive"
            triggerLabel={
              <>
                <Trash2Icon aria-hidden="true" />
                Borrar plato
              </>
            }
            title={name ? `¿Borrar «${name}»?` : "¿Borrar este plato?"}
            description="Se quitará de la carta en todos los idiomas. No se puede deshacer."
            confirmLabel="Borrar plato"
            onConfirm={onDelete}
          />
        </div>
      ) : null}
    </div>
  );
}
