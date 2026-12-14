import { isAllergenCode, type AllergenCode } from "@cartela/shared/allergens";
import { isUuid } from "@cartela/shared/common";
import { isAppLanguage } from "@cartela/shared/languages";

import { sortAllergenCodes } from "@/components/allergens/allergen-codes";
import { parsePriceInput, priceToInput } from "@/lib/format";
import { getLanguageInfo } from "@/lib/i18n/languages";
import type { Translations } from "@/lib/i18n/translations";

import type { EditorDish } from "./types";
import {
  DISH_FIELDS,
  fromFormTranslations,
  normalizeFormTranslations,
  toFormTranslations,
  validateTranslations,
  type FormTranslations,
} from "./translations";

/**
 * Formulario de plato. La MISMA validación se ejecuta en el cliente (UX) y en la server
 * action (seguridad), sobre los valores en bruto del formulario.
 */
export type DishFormValues = {
  translations: FormTranslations;
  /** Texto del input ("12,50"). Se ignora si `marketPrice`. */
  price: string;
  /** "Sin precio (según mercado)". */
  marketPrice: boolean;
  categoryId: string;
  allergens: string[];
  isAvailable: boolean;
};

/** Datos ya validados, listos para la base de datos. */
export type DishInput = {
  translations: Translations;
  price: number | null;
  categoryId: string;
  allergens: AllergenCode[];
  isAvailable: boolean;
};

export type DishFormResult = { ok: true; data: DishInput } | { ok: false; fieldErrors: Record<string, string> };

/** Valores iniciales: plato existente o uno nuevo en `categoryId`. */
export function dishToFormValues(dish: EditorDish | null, categoryId: string): DishFormValues {
  if (!dish) {
    return {
      translations: toFormTranslations({}),
      price: "",
      marketPrice: false,
      categoryId,
      allergens: [],
      isAvailable: true,
    };
  }
  return {
    translations: toFormTranslations(dish.translations),
    price: priceToInput(dish.price),
    marketPrice: dish.price === null,
    categoryId: dish.categoryId,
    allergens: [...dish.allergens],
    isAvailable: dish.isAvailable,
  };
}

/** Coerciona un valor desconocido (argumento de server action) a `DishFormValues`. */
export function normalizeDishFormValues(raw: unknown): DishFormValues {
  const r = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  return {
    translations: normalizeFormTranslations(r.translations),
    price: typeof r.price === "string" ? r.price : "",
    marketPrice: r.marketPrice === true,
    categoryId: typeof r.categoryId === "string" ? r.categoryId : "",
    allergens: Array.isArray(r.allergens) ? r.allergens.filter((c): c is string => typeof c === "string") : [],
    isAvailable: r.isAvailable !== false,
  };
}

export function validateDishForm(values: DishFormValues): DishFormResult {
  const fieldErrors = validateTranslations(values.translations, DISH_FIELDS);

  let price: number | null = null;
  if (!values.marketPrice) {
    if (!values.price.trim()) {
      fieldErrors.price =
        "Escribe el precio, por ejemplo 12,50. Si cambia cada día, marca «Sin precio (según mercado)».";
    } else {
      const parsed = parsePriceInput(values.price);
      if (!parsed.ok) fieldErrors.price = parsed.error;
      else price = parsed.value;
    }
  }

  if (!isUuid(values.categoryId)) fieldErrors.categoryId = "Elige una categoría.";

  if (values.allergens.some((code) => !isAllergenCode(code))) {
    fieldErrors.allergens = "Alguno de los alérgenos seleccionados no es válido.";
  }

  if (Object.keys(fieldErrors).length > 0) return { ok: false, fieldErrors };

  return {
    ok: true,
    data: {
      translations: fromFormTranslations(values.translations, DISH_FIELDS),
      price,
      categoryId: values.categoryId,
      allergens: sortAllergenCodes(values.allergens),
      isAvailable: values.isAvailable,
    },
  };
}

/** Orden de los campos para enfocar el primer error al enviar. */
export const DISH_FIELD_ORDER = ["es.name", "es.description", "price", "categoryId", "allergens"] as const;

/** Primer campo con error según el orden visual (o el primero que haya). */
export function firstErrorKey(fieldErrors: Record<string, string>): string | null {
  const keys = Object.keys(fieldErrors);
  if (keys.length === 0) return null;
  return DISH_FIELD_ORDER.find((k) => k in fieldErrors) ?? keys[0] ?? null;
}

/** Texto del resumen bajo la rejilla de alérgenos. */
export function allergenCountLabel(count: number): string {
  if (count === 0) return "Sin alérgenos marcados";
  return count === 1 ? "1 alérgeno marcado" : `${count} alérgenos marcados`;
}

const FIELD_LABELS: Record<string, string> = { price: "Precio", categoryId: "Categoría", allergens: "Alérgenos" };
const TEXT_FIELD_LABELS: Record<string, string> = { name: "Nombre", description: "Descripción" };

/** Nombre del campo con error para el resumen: «Nombre en castellano», «Descripción en francés», «Precio». */
export function errorFieldLabel(key: string): string {
  const [lang, field] = key.split(".");
  if (field && lang && isAppLanguage(lang)) {
    return `${TEXT_FIELD_LABELS[field] ?? field} en ${getLanguageInfo(lang).spanishName.toLowerCase()}`;
  }
  return FIELD_LABELS[key] ?? key;
}

/** Campos con error en el orden del formulario (para el aviso «Revisa 2 campos…»). */
export function orderedErrorKeys(fieldErrors: Record<string, string>): string[] {
  const keys = Object.keys(fieldErrors);
  const known = DISH_FIELD_ORDER.filter((k) => k in fieldErrors);
  return [...known, ...keys.filter((k) => !(known as readonly string[]).includes(k))];
}

/** «Revisa 2 campos para guardar el plato». */
export function errorSummaryTitle(count: number): string {
  return count === 1 ? "Revisa 1 campo para guardar el plato" : `Revisa ${count} campos para guardar el plato`;
}

/** Barra de guardar con errores: «Faltan 2 datos para poder guardar». */
export function missingDataLabel(count: number): string {
  return count === 1 ? "Falta 1 dato para poder guardar" : `Faltan ${count} datos para poder guardar`;
}
