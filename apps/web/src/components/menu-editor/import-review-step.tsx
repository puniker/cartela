"use client";

import { APP_LANGUAGES, isAppLanguage } from "@cartela/shared/languages";
import { ChevronDownIcon, ChevronRightIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { useState, type Ref } from "react";

import { EmptyState } from "@/components/common/empty-state";
import { StatusAlert } from "@/components/common/status-alert";
import { SelectField, TextAreaField, TextField } from "@/components/forms/fields";
import { Button } from "@/components/ui/button";
import { DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { getLanguageInfo } from "@/lib/i18n/languages";
import {
  categoryNameId,
  countReview,
  dishNameId,
  dishPriceId,
  languageNotice,
  setLanguage,
  updateCategory,
  updateDish,
  type ReviewCategory,
  type ReviewDish,
  type ReviewErrors,
  type ReviewState,
} from "@/lib/menu-editor/import-review";
import {
  ALLERGEN_REVIEW_TEXT,
  ALLERGEN_REVIEW_TITLE,
  MULTIPLE_PRICES_NOTE,
  TRUNCATED_NOTICE,
  dishesLabel,
  importButtonLabel,
  reviewDescription,
  rowErrorsSummary,
} from "@/lib/menu-editor/import-messages";
import type { AllergenOption } from "@/lib/menu-editor/types";
import { TRANSLATION_DESCRIPTION_MAX_LENGTH, TRANSLATION_NAME_MAX_LENGTH } from "@cartela/shared/translations";
import type { AppLanguage } from "@cartela/shared/languages";

import { ImportReviewAllergens } from "./import-review-allergens";

type Updater = (update: (state: ReviewState) => ReviewState) => void;

/**
 * Paso 3 de «Importar desde foto»: revisión editable de lo que propone la IA (idioma, categorías,
 * platos, precios y alérgenos). Nada se guarda aquí: «Importar» solo pide la confirmación
 * destructiva (`onImport`). Los campos se desactivan mientras se guarda (`saving`).
 */
export function ImportReviewStep({
  review,
  initialExpanded,
  errors,
  importError,
  allergens,
  enabledLanguages,
  saving,
  titleRef,
  onChange,
  onRemoveCategory,
  onRemoveDish,
  onAddCategory,
  onAddDish,
  onRestart,
  onCancel,
  onImport,
}: {
  review: ReviewState;
  /** Claves de las categorías desplegadas al entrar (≤ 3 categorías: todas; si no, la primera). */
  initialExpanded: readonly string[];
  errors: ReviewErrors | null;
  /** Error al importar (de la API): se muestra sobre la barra y se puede reintentar. */
  importError: string | null;
  allergens: readonly AllergenOption[];
  /** Idiomas activos del negocio (para avisar de que se activará el elegido). */
  enabledLanguages: readonly AppLanguage[];
  saving: boolean;
  titleRef?: Ref<HTMLHeadingElement>;
  onChange: Updater;
  onRemoveCategory: (key: string) => void;
  onRemoveDish: (key: string) => void;
  onAddCategory: () => void;
  onAddDish: (categoryKey: string) => void;
  onRestart: () => void;
  onCancel: () => void;
  onImport: () => void;
}) {
  const counts = countReview(review);
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(() => new Set(initialExpanded));
  const notice = languageNotice(review.language, enabledLanguages);
  const languageName = getLanguageInfo(review.language).spanishName;

  function toggle(key: string) {
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function addDish(categoryKey: string) {
    setExpanded((current) => new Set(current).add(categoryKey));
    onAddDish(categoryKey);
  }

  const hasDishes = review.categories.some((category) => category.dishes.length > 0);

  return (
    <>
      <DialogHeader className="shrink-0 px-6 pt-6 pr-14 text-left sm:px-7 sm:pt-7">
        <DialogTitle ref={titleRef} tabIndex={-1} className="outline-none">
          Revisa lo que hemos leído
        </DialogTitle>
        <DialogDescription>{reviewDescription(counts)}</DialogDescription>
      </DialogHeader>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
      <fieldset disabled={saving} className="flex min-w-0 flex-col gap-5 px-6 py-5 sm:px-7">
        <legend className="sr-only">Contenido de la carta que se va a importar</legend>

        <StatusAlert tone="warning" title={ALLERGEN_REVIEW_TITLE}>
          {ALLERGEN_REVIEW_TEXT}
        </StatusAlert>
        {review.truncated ? <StatusAlert tone="info">{TRUNCATED_NOTICE}</StatusAlert> : null}

        <div className="flex flex-col gap-3">
          <SelectField
            id="importar-idioma"
            name="language"
            label="Idioma de la carta"
            hint="Es el idioma en que está escrita tu carta en papel."
            value={review.language}
            onChange={(event) => {
              const value = event.target.value;
              if (isAppLanguage(value)) onChange((state) => setLanguage(state, value));
            }}
          >
            {APP_LANGUAGES.map((code) => (
              <option key={code} value={code}>
                {getLanguageInfo(code).spanishName}
              </option>
            ))}
          </SelectField>
          {notice.copyToSpanish ? (
            <StatusAlert tone="info">
              Guardaremos los textos en {languageName} y los copiaremos también en castellano como base provisional.
              Revísalos después en la pestaña Idiomas.
              {notice.willEnable ? ` Activaremos ${languageName} en tu carta.` : ""}
            </StatusAlert>
          ) : null}
          <p className="text-[13px] text-muted-foreground">{MULTIPLE_PRICES_NOTE}</p>
        </div>

        {!hasDishes ? (
          <EmptyState
            headingLevel="h3"
            title="No queda nada por importar"
            description="Has quitado todas las categorías. Añade una o vuelve a empezar con otras fotos."
            actions={
              <>
                <Button type="button" variant="secondary" onClick={onAddCategory}>
                  <PlusIcon aria-hidden="true" />
                  Añadir categoría
                </Button>
                <Button type="button" variant="secondary" onClick={onRestart}>
                  Empezar de nuevo
                </Button>
              </>
            }
          />
        ) : null}

        <div className="flex flex-col gap-4">
          {review.categories.map((category) => (
            <CategorySection
              key={category.key}
              category={category}
              open={expanded.has(category.key) || errors?.categories[category.key] !== undefined || categoryHasDishError(category, errors)}
              errors={errors}
              allergens={allergens}
              onToggle={() => toggle(category.key)}
              onChange={onChange}
              onRemoveCategory={() => onRemoveCategory(category.key)}
              onRemoveDish={onRemoveDish}
              onAddDish={() => addDish(category.key)}
            />
          ))}
          {hasDishes ? (
            <button
              type="button"
              onClick={onAddCategory}
              className="flex h-12 cursor-pointer items-center justify-center gap-2 rounded-md border-[1.5px] border-dashed border-border-strong text-[15px] font-bold text-primary outline-none hover:bg-primary-soft focus-visible:ring-[3px] focus-visible:ring-ring"
            >
              <PlusIcon aria-hidden="true" className="size-4.5" />
              Añadir categoría
            </button>
          ) : null}
        </div>
      </fieldset>
      </div>

      <div className="flex shrink-0 flex-col gap-3 border-t px-6 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-7">
        {errors && errors.count > 0 ? <StatusAlert tone="error">{rowErrorsSummary(errors.count)}</StatusAlert> : null}
        {importError ? <StatusAlert tone="error">{importError}</StatusAlert> : null}
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button type="button" variant="secondary" disabled={saving} onClick={onCancel}>
            Cancelar
          </Button>
          <Button type="button" disabled={saving || counts.dishes === 0} aria-busy={saving || undefined} onClick={onImport}>
            {saving ? <Spinner aria-hidden="true" role={undefined} aria-label={undefined} /> : null}
            {importButtonLabel(counts.dishes)}
          </Button>
        </div>
      </div>
    </>
  );
}

function categoryHasDishError(category: ReviewCategory, errors: ReviewErrors | null): boolean {
  return category.dishes.some((dish) => errors?.dishes[dish.key] !== undefined);
}

function CategorySection({
  category,
  open,
  errors,
  allergens,
  onToggle,
  onChange,
  onRemoveCategory,
  onRemoveDish,
  onAddDish,
}: {
  category: ReviewCategory;
  open: boolean;
  errors: ReviewErrors | null;
  allergens: readonly AllergenOption[];
  onToggle: () => void;
  onChange: Updater;
  onRemoveCategory: () => void;
  onRemoveDish: (key: string) => void;
  onAddDish: () => void;
}) {
  const headingId = `importar-cat-${category.key}-titulo`;
  const panelId = `importar-cat-${category.key}-panel`;
  const name = category.name.trim();
  const Chevron = open ? ChevronDownIcon : ChevronRightIcon;
  const categoryError = errors?.categories[category.key];

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <div className="flex min-h-12 items-center gap-1 rounded-md bg-muted px-1">
          <button
            type="button"
            aria-expanded={open}
            aria-controls={panelId}
            aria-label={open ? `Plegar la categoría «${name}»` : `Desplegar la categoría «${name}»`}
            onClick={onToggle}
            className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-md outline-none hover:bg-border focus-visible:ring-[3px] focus-visible:ring-ring"
          >
            <Chevron aria-hidden="true" className="size-5" />
          </button>
          <h3 id={headingId} className="m-0 min-w-0 flex-1">
            <Input
              id={categoryNameId(category.key)}
              name={`categoria-${category.key}`}
              aria-label="Nombre de la categoría"
              maxLength={TRANSLATION_NAME_MAX_LENGTH}
              autoComplete="off"
              placeholder="Categoría sin nombre"
              value={category.name}
              aria-invalid={categoryError ? true : undefined}
              aria-describedby={categoryError ? `${categoryNameId(category.key)}-error` : undefined}
              className="h-11 bg-card text-[17px] font-bold"
              onChange={(event) => {
                const value = event.target.value;
                onChange((state) => updateCategory(state, category.key, { name: value }));
              }}
            />
          </h3>
          <span className="shrink-0 text-[13px] text-muted-foreground">{dishesLabel(category.dishes.length)}</span>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Quitar la categoría «${name}»`}
            onClick={onRemoveCategory}
          >
            <Trash2Icon aria-hidden="true" />
          </Button>
        </div>
        {categoryError ? (
          <p id={`${categoryNameId(category.key)}-error`} className="px-2 text-[13px] font-semibold text-destructive">
            {categoryError}
          </p>
        ) : null}
      </div>

      <div id={panelId} hidden={!open} className="flex flex-col gap-5">

        {category.dishes.map((dish, index) => (
          <DishFieldset
            key={dish.key}
            dish={dish}
            index={index}
            categoryName={name}
            errors={errors?.dishes[dish.key]}
            allergens={allergens}
            onChange={onChange}
            onRemove={() => onRemoveDish(dish.key)}
          />
        ))}

        <Button type="button" variant="secondary" className="self-start" onClick={onAddDish}>
          <PlusIcon aria-hidden="true" />
          Añadir plato
        </Button>
      </div>
    </section>
  );
}

function DishFieldset({
  dish,
  index,
  categoryName,
  errors,
  allergens,
  onChange,
  onRemove,
}: {
  dish: ReviewDish;
  index: number;
  categoryName: string;
  errors?: { name?: string; price?: string } | undefined;
  allergens: readonly AllergenOption[];
  onChange: Updater;
  onRemove: () => void;
}) {
  const priceId = dishPriceId(dish.key);
  const dishName = dish.name.trim();
  const patch = (changes: Parameters<typeof updateDish>[2]) => onChange((state) => updateDish(state, dish.key, changes));

  return (
    <fieldset className="flex min-w-0 flex-col gap-4 rounded-md border-2 border-border-strong bg-card p-4 shadow-sm">
      <legend className="sr-only">
        Plato {index + 1} de «{categoryName}»
      </legend>
      <div className="-mx-4 -mt-4 flex items-center justify-between gap-2 rounded-t-[6px] border-b bg-primary-soft py-1 pr-2 pl-4">
        <span aria-hidden="true" className="text-[13px] font-bold tracking-wide text-on-primary-soft uppercase">
          Plato {index + 1}
        </span>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={dishName === "" ? "Quitar el plato sin nombre" : `Quitar el plato «${dishName}»`}
          onClick={onRemove}
        >
          <Trash2Icon aria-hidden="true" />
        </Button>
      </div>
      <TextField
        id={dishNameId(dish.key)}
        name={`plato-${dish.key}`}
        label="Nombre del plato"
        maxLength={TRANSLATION_NAME_MAX_LENGTH}
        autoComplete="off"
        value={dish.name}
        error={errors?.name}
        onChange={(event) => patch({ name: event.target.value })}
      />

      <TextAreaField
        id={`importar-descripcion-${dish.key}`}
        name={`descripcion-${dish.key}`}
        label="Descripción"
        optional
        rows={2}
        maxLength={TRANSLATION_DESCRIPTION_MAX_LENGTH}
        value={dish.description}
        onChange={(event) => patch({ description: event.target.value })}
      />

      <div className="flex min-w-0 flex-col gap-2 sm:max-w-60">
        <Label htmlFor={priceId}>Precio en euros</Label>
        <div className="relative">
          <Input
            id={priceId}
            name={`precio-${dish.key}`}
            inputMode="decimal"
            autoComplete="off"
            placeholder="0,00"
            value={dish.price}
            aria-invalid={errors?.price ? true : undefined}
            aria-describedby={`${priceId}-ayuda`}
            onChange={(event) => patch({ price: event.target.value })}
            className="pr-10 tabular-nums"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-lg text-muted-foreground"
          >
            €
          </span>
        </div>
        <p
          id={`${priceId}-ayuda`}
          className={errors?.price ? "text-[13px] font-semibold text-destructive" : "text-[13px] text-muted-foreground"}
        >
          {errors?.price ?? (dish.price.trim() === "" ? "Sin precio: saldrá sin precio en la carta." : "")}
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <Label asChild>
          <span>Alérgenos</span>
        </Label>
        <ImportReviewAllergens
          id={`importar-alergenos-${dish.key}`}
          options={allergens}
          selected={dish.allergens}
          suggested={dish.suggested}
          onChange={(codes) => patch({ allergens: codes as ReviewDish["allergens"] })}
        />
      </div>
    </fieldset>
  );
}
