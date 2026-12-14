"use client";

import { BASE_LANGUAGE, type AppLanguage } from "@cartela/shared/languages";
import {
  ArrowLeftIcon,
  CheckIcon,
  ChevronRightIcon,
  CopyIcon,
  EllipsisVerticalIcon,
  ExternalLinkIcon,
  Trash2Icon,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent, type MouseEvent } from "react";
import { toast } from "sonner";

import {
  createDishAction,
  deleteDishAction,
  duplicateDishAction,
  setDishImageAction,
  updateDishAction,
} from "@/app/panel/carta/actions";
import { PageHeader } from "@/app/panel/_components/page-header";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { StatusAlert } from "@/components/common/status-alert";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { uploadImage, type UploadResult } from "@/lib/api/upload";
import { getLanguageInfo } from "@/lib/i18n/languages";
import {
  dishToFormValues,
  errorFieldLabel,
  errorSummaryTitle,
  firstErrorKey,
  missingDataLabel,
  orderedErrorKeys,
  validateDishForm,
  type DishFormValues,
} from "@/lib/menu-editor/dish-form";
import { SAVE_FAILED } from "@/lib/menu-editor/messages";
import { categoryHref, dishHref, MENU_PATH } from "@/lib/menu-editor/routes";
import { DISH_FIELDS, textTabStatus, type TextTabStatus, type TranslationField } from "@/lib/menu-editor/translations";
import type { AllergenOption, EditorDish } from "@/lib/menu-editor/types";
import { cn } from "@/lib/utils";

import { AllergenSelector } from "./allergen-selector";
import { DishPhotoField, type PhotoChange } from "./dish-photo-field";
import { DishPreview } from "./dish-preview";
import { MOBILE_ACTION_BAR } from "./editor-top-bar";
import { EditorSection } from "./editor-section";
import { LanguageTabs, StatusDot } from "./language-tabs";
import { PriceAndCategoryFields } from "./price-field";
import { TranslationFields, translationFieldId } from "./translation-fields";

const ID = "plato";

export type DishEditorProps = {
  businessId: string;
  publicUrl: string;
  /** Idiomas activos (con el castellano), en orden canónico. */
  languages: AppLanguage[];
  categories: { id: string; name: string }[];
  allergens: AllergenOption[];
  /** `null` = plato nuevo. */
  dish: EditorDish | null;
  /** Categoría inicial de un plato nuevo. */
  initialCategoryId: string;
  /** Pestaña de idioma al abrir (`?idioma=`, desde «Traducir» en Carta · Idiomas). */
  initialLanguage?: AppLanguage | null;
  /** Adónde volver al guardar o salir (Carta con la categoría, o Carta · Idiomas). */
  backHref?: string;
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

function sameTexts(a: DishFormValues, b: DishFormValues, lang: AppLanguage): boolean {
  return a.translations[lang].name === b.translations[lang].name && a.translations[lang].description === b.translations[lang].description;
}

/** Idiomas con cambios, o `null` si cambia algo más que los textos (precio, foto, alérgenos…). */
function changedLanguages(values: DishFormValues, baseline: DishFormValues, languages: AppLanguage[]): AppLanguage[] | null {
  const others = (v: DishFormValues) => JSON.stringify([v.price, v.marketPrice, v.categoryId, v.allergens, v.isAvailable]);
  if (others(values) !== others(baseline)) return null;
  return languages.filter((lang) => !sameTexts(values, baseline, lang));
}

/**
 * Editar plato y Nuevo plato (diseños eVTMn, QcUCb y yFOCi): migas, Foto, Nombre y descripción
 * con pestañas de idioma (punto verde/ámbar/rojo), Precio y categoría (con «Según mercado»),
 * Alérgenos; en el lateral, «Así se ve en la carta», Disponible y Eliminar. Barra fija «Cambios
 * sin guardar · Descartar · Guardar cambios» (en móvil sustituye a la barra de pestañas).
 * «Duplicar» (D11) copia el plato guardado. La foto se sube al guardar con un ticket de la API
 * (`dish-images/{business_id}/{dish_id}/…`) y la ruta se guarda con una server action.
 */
export function DishEditor({
  businessId,
  publicUrl,
  languages,
  categories,
  allergens,
  dish,
  initialCategoryId,
  initialLanguage,
  backHref,
  currentImageUrl,
}: DishEditorProps) {
  const router = useRouter();
  const [savedId, setSavedId] = useState<string | null>(dish?.id ?? null);
  const [baseline, setBaseline] = useState<DishFormValues>(() => dishToFormValues(dish, initialCategoryId));
  const [values, setValues] = useState<DishFormValues>(baseline);
  const [photo, setPhoto] = useState<PhotoChange>({ kind: "keep" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [lang, setLang] = useState<AppLanguage>(
    initialLanguage && languages.includes(initialLanguage) ? initialLanguage : BASE_LANGUAGE,
  );
  const [leaveTo, setLeaveTo] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmDuplicate, setConfirmDuplicate] = useState(false);
  const menuTriggerRef = useRef<HTMLButtonElement>(null);
  const focusTarget = useRef<string | null>(null);

  const isNew = savedId === null;
  const dirty = JSON.stringify(values) !== JSON.stringify(baseline) || photo.kind !== "keep";
  const errorKeys = orderedErrorKeys(errors);
  const statuses = Object.fromEntries(
    languages.map((l) => [l, textTabStatus(values.translations, l, DISH_FIELDS, errors)]),
  ) as Record<AppLanguage, TextTabStatus>;
  const savedCategoryId = baseline.categoryId;
  const categoryLabel = categories.find((c) => c.id === savedCategoryId)?.name ?? "Carta";
  const returnHref = backHref ?? categoryHref(savedCategoryId);
  const name = values.translations.es.name.trim() || (dish ? baseline.translations.es.name.trim() : "");
  const title = isNew ? "Nuevo plato" : name || "Plato sin nombre";

  useEffect(() => {
    const id = focusTarget.current;
    if (!id) return;
    focusTarget.current = null;
    document.getElementById(id)?.focus();
  });

  // Avisa al cerrar o recargar la pestaña con cambios sin guardar.
  useEffect(() => {
    if (!dirty || pending) return;
    function onBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
    }
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty, pending]);

  function update(patch: Partial<DishFormValues>) {
    setValues((v) => ({ ...v, ...patch }));
  }

  function setTranslation(l: AppLanguage, field: TranslationField, value: string) {
    setValues((v) => ({
      ...v,
      translations: { ...v.translations, [l]: { ...v.translations[l], [field]: value } },
    }));
  }

  /** Enlaces internos (migas, volver): con cambios sin guardar, primero se confirma. */
  function guardLink(event: MouseEvent<HTMLAnchorElement>, href: string) {
    if (!dirty || event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    setLeaveTo(href);
  }

  function showErrors(fieldErrors: Record<string, string>) {
    setErrors(fieldErrors);
    // Solo se puede enfocar un campo visible: el de una pestaña de idioma activo o los demás.
    const visible = Object.keys(fieldErrors).filter((k) => {
      const [maybeLang, field] = k.split(".");
      return !field || languages.includes(maybeLang as AppLanguage);
    });
    const key = firstErrorKey(Object.fromEntries(visible.map((k) => [k, fieldErrors[k]!])));
    if (!key) return;
    const [maybeLang, field] = key.split(".");
    if (field) setLang(maybeLang as AppLanguage);
    focusTarget.current = fieldDomId(key);
  }

  function uploadPhoto(dishId: string, file: File): Promise<UploadResult> {
    return uploadImage({ businessId, kind: "dish_image", dishId }, file);
  }

  function discard() {
    setValues(baseline);
    setPhoto({ kind: "keep" });
    setErrors({});
    setFormError(null);
    toast.success("Cambios descartados.");
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const parsed = validateDishForm(values);
    if (!parsed.ok) {
      setFormError(null);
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
        // Volver a guardar edita en lugar de duplicar (`savedId`). Se navega cuando la foto ya
        // está asignada (o ha fallado).
        if (photo.kind === "new") {
          const uploaded = await uploadPhoto(id, photo.file);
          const saved = uploaded.ok ? await setDishImageAction(businessId, id, uploaded.path) : uploaded;
          if (!saved.ok) {
            window.history.replaceState(null, "", dishHref(id));
            setFormError(`El plato se ha guardado, pero la foto no: ${saved.error} Pulsa «Guardar plato» para intentarlo otra vez.`);
            return;
          }
        }
        toast.success("Plato creado. Ya sale en la carta.");
        router.push(categoryHref(values.categoryId));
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
      toast.success("Cambios del plato guardados.");
      router.push(backHref ?? categoryHref(values.categoryId));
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
      if (!result.ok) {
        setFormError(result.error);
        return;
      }
      setBaseline(values);
      setPhoto({ kind: "keep" });
      toast.success("Plato borrado.");
      router.push(categoryHref(savedCategoryId));
    } catch {
      setFormError(SAVE_FAILED);
    }
  }

  async function onDuplicate() {
    if (!savedId) return;
    try {
      const result = await duplicateDishAction(businessId, savedId);
      if (!result.ok) {
        setFormError(result.error);
        return;
      }
      // Lo que no se ha guardado no va a la copia: se descarta antes de salir.
      setValues(baseline);
      setPhoto({ kind: "keep" });
      toast.success("Plato duplicado. Ahora estás editando la copia.");
      router.push(dishHref(result.data.id));
    } catch {
      setFormError(SAVE_FAILED);
    }
  }

  function requestDuplicate() {
    if (dirty) setConfirmDuplicate(true);
    else void onDuplicate();
  }

  const changed = dirty && photo.kind === "keep" ? changedLanguages(values, baseline, languages) : null;
  const changedLang = changed && changed.length === 1 && changed[0] !== BASE_LANGUAGE ? changed[0] : null;
  const barStatus: { tone: TextTabStatus; text: string } =
    errorKeys.length > 0
      ? { tone: "error", text: missingDataLabel(errorKeys.length) }
      : dirty
        ? {
            tone: "incomplete",
            text: changedLang ? `Cambios sin guardar en ${getLanguageInfo(changedLang).nativeName}` : "Cambios sin guardar",
          }
        : isNew
          ? { tone: "empty", text: "Escribe el nombre y el precio para guardarlo" }
          : { tone: "complete", text: "Todo guardado" };
  const allergenCount = values.allergens.length;

  const actionsMenu = isNew ? null : (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button ref={menuTriggerRef} type="button" variant="neutral" size="icon" aria-label="Más opciones del plato">
          <EllipsisVerticalIcon aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuItem onSelect={requestDuplicate} className="md:hidden">
          <CopyIcon aria-hidden="true" />
          Duplicar plato
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <a href={publicUrl} target="_blank" rel="noopener">
            <ExternalLinkIcon aria-hidden="true" />
            Ver la carta<span className="sr-only"> (se abre en una pestaña nueva)</span>
          </a>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={() => setConfirmDelete(true)}>
          <Trash2Icon aria-hidden="true" />
          Eliminar plato…
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <div className="flex flex-col gap-5 max-md:pb-[var(--mobile-action-bar,0px)] md:gap-6">
      {/* Móvil: volver, título y más opciones (diseño yFOCi). */}
      <div className="-mt-1 flex items-center gap-2 md:hidden">
        <Button asChild variant="ghost" size="icon" className="-ml-2 text-foreground">
          <Link href={returnHref} aria-label="Volver a la carta" onClick={(e) => guardLink(e, returnHref)}>
            <ArrowLeftIcon aria-hidden="true" />
          </Link>
        </Button>
        <h1 className="min-w-0 flex-1 truncate text-lg font-bold">{isNew ? "Nuevo plato" : "Editar plato"}</h1>
        {actionsMenu}
      </div>

      {/* Tablet y escritorio: migas y cabecera. */}
      <div className="flex flex-col gap-3 max-md:hidden">
        <nav aria-label="Migas de pan">
          <ol className="flex flex-wrap items-center gap-2 text-sm">
            <li>
              <Link href={MENU_PATH} onClick={(e) => guardLink(e, MENU_PATH)} className="rounded-xs font-medium text-primary hover:underline">
                Carta
              </Link>
            </li>
            <ChevronRightIcon aria-hidden="true" className="size-4 text-muted-foreground" />
            <li>
              <Link
                href={categoryHref(savedCategoryId)}
                onClick={(e) => guardLink(e, categoryHref(savedCategoryId))}
                className="rounded-xs font-medium text-primary hover:underline"
              >
                {categoryLabel}
              </Link>
            </li>
            <ChevronRightIcon aria-hidden="true" className="size-4 text-muted-foreground" />
            <li aria-current="page" className="font-bold">
              {isNew ? "Nuevo plato" : name || "Plato sin nombre"}
            </li>
          </ol>
        </nav>
        <PageHeader
          title={title}
          actions={
            isNew ? null : (
              <>
                <Button type="button" variant="secondary" onClick={requestDuplicate}>
                  <CopyIcon aria-hidden="true" />
                  Duplicar
                </Button>
                {actionsMenu}
              </>
            )
          }
        />
      </div>

      {errorKeys.length > 0 ? (
        <StatusAlert tone="error" title={errorSummaryTitle(errorKeys.length)}>
          {errorKeys.map(errorFieldLabel).join(" · ")}. Te llevamos al primero al pulsar Guardar.
        </StatusAlert>
      ) : null}
      {formError ? <StatusAlert tone="error">{formError}</StatusAlert> : null}

      <form
        id="plato-formulario"
        noValidate
        onSubmit={onSubmit}
        aria-busy={pending || undefined}
        className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 md:gap-6 lg:grid-cols-[minmax(0,1fr)_320px] xl:grid-cols-[minmax(0,1fr)_380px]"
      >
        <div className="flex min-w-0 flex-col gap-5 md:gap-6">
          <EditorSection
            id={`${ID}-foto`}
            title="Foto"
            className="max-md:border-0 max-md:bg-transparent max-md:p-0"
            titleClassName="max-md:sr-only"
          >
            <DishPhotoField currentUrl={currentImageUrl} change={photo} onChange={setPhoto} />
          </EditorSection>

          <EditorSection
            id={`${ID}-textos`}
            title="Nombre y descripción"
            description={
              languages.length > 1
                ? "Escríbelo en castellano y añade cada idioma cuando puedas. Si falta uno, la carta muestra el castellano."
                : "En castellano. Cuando actives más idiomas, podrás traducirlo aquí."
            }
            className="max-md:border-0 max-md:bg-transparent max-md:p-0 max-md:[&>div:first-child]:sr-only"
          >
            <LanguageTabs languages={languages} active={lang} onChange={setLang} statuses={statuses} showNames>
              {(l) => (
                <TranslationFields idBase={ID} lang={l} values={values.translations} errors={errors} onChange={setTranslation} />
              )}
            </LanguageTabs>
          </EditorSection>

          <EditorSection
            id={`${ID}-precio-categoria`}
            title="Precio y categoría"
            className="max-md:border-0 max-md:bg-transparent max-md:p-0"
            titleClassName="max-md:sr-only"
          >
            <PriceAndCategoryFields
              idBase={ID}
              price={values.price}
              marketPrice={values.marketPrice}
              categoryId={values.categoryId}
              categories={categories}
              onPriceChange={(price) => update({ price })}
              onMarketPriceChange={(marketPrice) => update({ marketPrice })}
              onCategoryChange={(categoryId) => update({ categoryId })}
              priceError={errors.price}
              categoryError={errors.categoryId}
            />
          </EditorSection>

          <EditorSection
            id={`${ID}-bloque-alergenos`}
            title="Alérgenos"
            description={
              <span className="max-md:sr-only">
                Marca todos los que lleve. En la carta salen con icono y texto, traducidos de forma oficial a cada idioma.
              </span>
            }
            aside={
              <span className="text-[13px] text-muted-foreground md:hidden">
                {allergenCount === 1 ? "1 marcado" : `${allergenCount} marcados`}
              </span>
            }
            className="max-md:border-0 max-md:bg-transparent max-md:p-0"
            titleClassName="max-md:font-sans max-md:text-[15px]"
          >
            <AllergenSelector
              id={`${ID}-alergenos`}
              options={allergens}
              selected={values.allergens}
              onChange={(codes) => update({ allergens: codes })}
              error={errors.allergens}
            />
          </EditorSection>
        </div>

        <div className="flex min-w-0 flex-col gap-5 md:gap-6 lg:sticky lg:top-8">
          <div className="max-md:hidden">
            <DishPreview values={values} lang={lang} allergens={allergens} />
          </div>

          <AvailabilityCard checked={values.isAvailable} onChange={(isAvailable) => update({ isAvailable })} />

          {isNew ? null : (
            <section aria-labelledby="plato-eliminar" className="flex flex-col gap-3 rounded-lg border bg-card p-5">
              <h2 id="plato-eliminar" className="font-display text-lg leading-tight font-bold">
                Eliminar plato
              </h2>
              <p className="text-sm text-muted-foreground">
                Se borra de todos los idiomas. Si solo se ha acabado, mejor márcalo como agotado.
              </p>
              <Button
                type="button"
                variant="secondary"
                className="self-start border-destructive text-destructive hover:bg-destructive-soft"
                onClick={() => setConfirmDelete(true)}
              >
                <Trash2Icon aria-hidden="true" />
                Eliminar plato
              </Button>
            </section>
          )}
        </div>

        {/* Barra de guardar: fija abajo en móvil (sustituye a la de pestañas) y pegada al pie desde 768 px. */}
        <div
          {...MOBILE_ACTION_BAR}
          className={cn(
            "fixed inset-x-0 bottom-0 z-30 border-t bg-background px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]",
            "md:sticky md:bottom-4 md:mx-0 md:flex md:items-center md:gap-3 md:rounded-lg md:border md:bg-card md:px-6 md:py-4 md:shadow-toast lg:col-span-2",
          )}
        >
          <p aria-live="polite" className="flex min-w-0 flex-1 items-center gap-2.5 text-[15px] font-semibold max-md:sr-only">
            <StatusDot status={barStatus.tone} className="size-2.5" />
            {barStatus.text}
          </p>
          {dirty ? (
            <Button type="button" variant="secondary" onClick={discard} className="max-md:hidden">
              Descartar
            </Button>
          ) : null}
          {/* Plato guardado y sin cambios («Todo guardado»): desactivado, como «Publicar diseño» y el QR. */}
          <Button
            type="submit"
            disabled={pending || (!isNew && !dirty)}
            aria-busy={pending || undefined}
            className="w-full md:w-auto"
          >
            {pending ? <Spinner aria-hidden="true" role={undefined} aria-label={undefined} /> : <CheckIcon aria-hidden="true" />}
            {pending ? "Guardando…" : isNew ? "Guardar plato" : "Guardar cambios"}
          </Button>
        </div>
      </form>

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        returnFocusRef={menuTriggerRef}
        title={name ? `¿Eliminar «${name}»?` : "¿Eliminar este plato?"}
        description="Se borra de la carta en todos los idiomas. No se puede deshacer."
        confirmLabel="Eliminar plato"
        onConfirm={onDelete}
      />
      <ConfirmDialog
        open={confirmDuplicate}
        onOpenChange={setConfirmDuplicate}
        title="¿Duplicar sin guardar?"
        description="La copia se hace con lo último que guardaste. Los cambios que no has guardado se pierden."
        confirmLabel="Duplicar"
        cancelLabel="Seguir editando"
        danger={false}
        onConfirm={onDuplicate}
      />
      <ConfirmDialog
        open={leaveTo !== null}
        onOpenChange={(open) => {
          if (!open) setLeaveTo(null);
        }}
        title="¿Salir sin guardar?"
        description="Perderás los cambios que no has guardado."
        confirmLabel="Salir sin guardar"
        cancelLabel="Seguir editando"
        onConfirm={() => {
          const href = leaveTo;
          setValues(baseline);
          setPhoto({ kind: "keep" });
          if (href) router.push(href);
        }}
      />
    </div>
  );
}

/** «Disponible · Apágalo cuando se acabe» (lateral del editor). Se guarda con el plato. */
function AvailabilityCard({ checked, onChange }: { checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <div className="flex items-center gap-4 rounded-lg border bg-card p-5">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <Label htmlFor={`${ID}-disponible`} className="cursor-pointer font-display text-lg leading-tight font-bold">
          Disponible
        </Label>
        <p id={`${ID}-disponible-ayuda`} className="text-sm text-muted-foreground">
          {checked ? "Apágalo cuando se acabe." : "Agotado: no sale en la carta hasta que lo vuelvas a encender."}
        </p>
      </div>
      <Switch
        id={`${ID}-disponible`}
        checked={checked}
        onCheckedChange={onChange}
        aria-describedby={`${ID}-disponible-ayuda`}
      />
    </div>
  );
}
