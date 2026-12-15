import { isAllergenCode, type AllergenCode } from "@cartela/shared/allergens";
import { APP_LANGUAGES, isAppLanguage, type AppLanguage } from "@cartela/shared/languages";
import { IMPORT_MAX_CATEGORIES, IMPORT_MAX_DISHES } from "@cartela/shared/menu-import";
import type { ImportProposal } from "@cartela/shared/schemas";

import { parsePriceInput, priceToInput } from "@/lib/format";

import type { MenuCounts } from "./import-messages";

/*
 * Estado de la revisión de «Importar desde foto»: lo que propone la IA, editable. Todo son
 * funciones puras: nada se guarda ni se llama a la API hasta la confirmación explícita.
 */

export type ReviewDish = {
  key: string;
  name: string;
  description: string;
  /** Texto del input en euros con coma («9,50»); vacío = sin precio. */
  price: string;
  allergens: AllergenCode[];
  /** Alérgenos que propuso la IA (para el distintivo «Sugerido por la IA»; se conserva al desmarcar). */
  suggested: AllergenCode[];
};

export type ReviewCategory = { key: string; name: string; dishes: ReviewDish[] };

export type ReviewState = {
  language: AppLanguage;
  categories: ReviewCategory[];
  truncated: boolean;
};

export const NAME_REQUIRED = "Escribe el nombre.";
export const PRICE_INVALID = "Escribe un precio válido, por ejemplo 9,50.";

export type KeyGenerator = () => string;

export function createKeyGenerator(prefix = "i"): KeyGenerator {
  let counter = 0;
  return () => `${prefix}${++counter}`;
}

export function reviewFromProposal(proposal: ImportProposal, nextKey: KeyGenerator): ReviewState {
  return {
    language: isAppLanguage(proposal.language) ? proposal.language : "es",
    truncated: proposal.truncated,
    categories: proposal.categories.map((category) => ({
      key: nextKey(),
      name: category.name,
      dishes: category.dishes.map((dish) => {
        const allergens = dish.allergens.filter(isAllergenCode);
        return {
          key: nextKey(),
          name: dish.name,
          description: dish.description ?? "",
          price: dish.price_cents === null ? "" : priceToInput(dish.price_cents / 100),
          allergens,
          suggested: allergens,
        };
      }),
    })),
  };
}

// ---------------------------------------------------------------------------
// Edición
// ---------------------------------------------------------------------------

export function setLanguage(state: ReviewState, language: AppLanguage): ReviewState {
  return APP_LANGUAGES.includes(language) ? { ...state, language } : state;
}

export function updateCategory(state: ReviewState, key: string, patch: Partial<Pick<ReviewCategory, "name">>): ReviewState {
  return { ...state, categories: state.categories.map((c) => (c.key === key ? { ...c, ...patch } : c)) };
}

export function updateDish(
  state: ReviewState,
  dishKey: string,
  patch: Partial<Pick<ReviewDish, "name" | "description" | "price" | "allergens">>,
): ReviewState {
  return {
    ...state,
    categories: state.categories.map((c) => ({
      ...c,
      dishes: c.dishes.map((d) => (d.key === dishKey ? { ...d, ...patch } : d)),
    })),
  };
}

export function addCategory(state: ReviewState, key: string): ReviewState {
  return { ...state, categories: [...state.categories, { key, name: "", dishes: [] }] };
}

export function addDish(state: ReviewState, categoryKey: string, key: string): ReviewState {
  const dish: ReviewDish = { key, name: "", description: "", price: "", allergens: [], suggested: [] };
  return {
    ...state,
    categories: state.categories.map((c) => (c.key === categoryKey ? { ...c, dishes: [...c.dishes, dish] } : c)),
  };
}

export type RemovedCategory = { category: ReviewCategory; index: number };
export type RemovedDish = { dish: ReviewDish; categoryKey: string; index: number };

export function removeCategory(state: ReviewState, key: string): { state: ReviewState; removed: RemovedCategory | null } {
  const index = state.categories.findIndex((c) => c.key === key);
  if (index === -1) return { state, removed: null };
  return {
    state: { ...state, categories: state.categories.filter((c) => c.key !== key) },
    removed: { category: state.categories[index]!, index },
  };
}

export function restoreCategory(state: ReviewState, removed: RemovedCategory): ReviewState {
  if (state.categories.some((c) => c.key === removed.category.key)) return state;
  const categories = [...state.categories];
  categories.splice(Math.min(removed.index, categories.length), 0, removed.category);
  return { ...state, categories };
}

export function removeDish(state: ReviewState, dishKey: string): { state: ReviewState; removed: RemovedDish | null } {
  for (const category of state.categories) {
    const index = category.dishes.findIndex((d) => d.key === dishKey);
    if (index === -1) continue;
    return {
      state: {
        ...state,
        categories: state.categories.map((c) =>
          c.key === category.key ? { ...c, dishes: c.dishes.filter((d) => d.key !== dishKey) } : c,
        ),
      },
      removed: { dish: category.dishes[index]!, categoryKey: category.key, index },
    };
  }
  return { state, removed: null };
}

export function restoreDish(state: ReviewState, removed: RemovedDish): ReviewState {
  if (state.categories.some((c) => c.dishes.some((d) => d.key === removed.dish.key))) return state;
  return {
    ...state,
    categories: state.categories.map((c) => {
      if (c.key !== removed.categoryKey) return c;
      const dishes = [...c.dishes];
      dishes.splice(Math.min(removed.index, dishes.length), 0, removed.dish);
      return { ...c, dishes };
    }),
  };
}

/** ¿Ha cambiado algo respecto a la propuesta inicial? (decide si hay que preguntar al descartar). */
export function isEdited(initial: ReviewState, current: ReviewState): boolean {
  return JSON.stringify(initial) !== JSON.stringify(current);
}

// ---------------------------------------------------------------------------
// Recuentos y validación
// ---------------------------------------------------------------------------

/** Categorías con al menos un plato (las vacías se descartan solas al importar) y platos totales. */
export function countReview(state: ReviewState): MenuCounts {
  const withDishes = state.categories.filter((c) => c.dishes.length > 0);
  return { categories: withDishes.length, dishes: withDishes.reduce((total, c) => total + c.dishes.length, 0) };
}

export type ReviewErrors = {
  categories: Record<string, string>;
  dishes: Record<string, { name?: string; price?: string }>;
  /** Filas (categorías y platos) con algún error. */
  count: number;
};

export function validateReview(state: ReviewState): ReviewErrors {
  const errors: ReviewErrors = { categories: {}, dishes: {}, count: 0 };
  for (const category of state.categories) {
    if (category.dishes.length === 0) continue;
    if (category.name.trim() === "") {
      errors.categories[category.key] = NAME_REQUIRED;
      errors.count += 1;
    }
    for (const dish of category.dishes) {
      const dishErrors: { name?: string; price?: string } = {};
      if (dish.name.trim() === "") dishErrors.name = NAME_REQUIRED;
      if (!parsePriceInput(dish.price).ok) dishErrors.price = PRICE_INVALID;
      if (dishErrors.name || dishErrors.price) {
        errors.dishes[dish.key] = dishErrors;
        errors.count += 1;
      }
    }
  }
  return errors;
}

/** Primer elemento con error en orden de pantalla (`id` del campo a enfocar). */
export function firstErrorFieldId(state: ReviewState, errors: ReviewErrors): string | null {
  for (const category of state.categories) {
    if (errors.categories[category.key]) return categoryNameId(category.key);
    for (const dish of category.dishes) {
      const e = errors.dishes[dish.key];
      if (e?.name) return dishNameId(dish.key);
      if (e?.price) return dishPriceId(dish.key);
    }
  }
  return null;
}

export const categoryNameId = (key: string) => `importar-categoria-${key}`;
export const dishNameId = (key: string) => `importar-plato-${key}`;
export const dishPriceId = (key: string) => `importar-precio-${key}`;

// ---------------------------------------------------------------------------
// Envío
// ---------------------------------------------------------------------------

/** Contenido revisado que recibe la server action de importación (sin `confirm_replace`). */
export type ImportActionInput = {
  language: AppLanguage;
  categories: Array<{
    name: string;
    dishes: Array<{ name: string; description: string | null; price_cents: number | null; allergens: AllergenCode[] }>;
  }>;
};

/**
 * Contenido listo para enviar: sin categorías vacías, textos recortados, precio en céntimos
 * (vacío = `null`). Devuelve `null` si hay errores de validación o no queda ningún plato.
 */
export function buildImportInput(state: ReviewState): ImportActionInput | null {
  if (validateReview(state).count > 0) return null;
  const categories = state.categories
    .filter((c) => c.dishes.length > 0)
    .map((category) => ({
      name: category.name.trim(),
      dishes: category.dishes.map((dish) => {
        const parsed = parsePriceInput(dish.price);
        const euros = parsed.ok ? parsed.value : null;
        return {
          name: dish.name.trim(),
          description: dish.description.trim() === "" ? null : dish.description.trim(),
          price_cents: euros === null ? null : Math.round(euros * 100),
          allergens: dish.allergens,
        };
      }),
    }));
  if (categories.length === 0) return null;
  return { language: state.language, categories };
}

/**
 * Comprobación en la server action antes de llamar a la API (que vuelve a validarlo todo): un
 * argumento de acción no es de fiar. Devuelve el código de error o `null` si es válido.
 */
export function importInputError(input: unknown): "validation_failed" | "invalid_allergen" | "import_too_large" | null {
  if (!input || typeof input !== "object") return "validation_failed";
  const { language, categories } = input as Partial<ImportActionInput>;
  if (!isAppLanguage(language) || !Array.isArray(categories)) return "validation_failed";
  if (categories.length > IMPORT_MAX_CATEGORIES) return "import_too_large";

  let dishes = 0;
  let allergenProblem = false;
  for (const category of categories) {
    if (!category || typeof category !== "object" || typeof category.name !== "string") return "validation_failed";
    if (category.name.trim() === "" || !Array.isArray(category.dishes)) return "validation_failed";
    for (const dish of category.dishes) {
      dishes += 1;
      if (!dish || typeof dish !== "object" || typeof dish.name !== "string" || dish.name.trim() === "") {
        return "validation_failed";
      }
      if (dish.description !== null && typeof dish.description !== "string") return "validation_failed";
      if (dish.price_cents !== null && !(Number.isInteger(dish.price_cents) && dish.price_cents >= 0)) {
        return "validation_failed";
      }
      if (!Array.isArray(dish.allergens)) return "validation_failed";
      if (!dish.allergens.every(isAllergenCode)) allergenProblem = true;
    }
  }
  if (dishes > IMPORT_MAX_DISHES) return "import_too_large";
  return allergenProblem ? "invalid_allergen" : null;
}

export type PressImportResult =
  | { kind: "invalid"; errors: ReviewErrors }
  | { kind: "empty" }
  | { kind: "confirm"; input: ImportActionInput };

/**
 * Pulsar «Importar»: NUNCA llama a la API. Valida y, si todo está bien, pide la confirmación
 * destructiva (`confirm`); solo «Borrar mi carta e importar» ejecuta la importación.
 */
export function pressImport(state: ReviewState): PressImportResult {
  const errors = validateReview(state);
  if (errors.count > 0) return { kind: "invalid", errors };
  const input = buildImportInput(state);
  return input ? { kind: "confirm", input } : { kind: "empty" };
}

/** Aviso de idioma no castellano y si hay que activarlo (`enabledLanguages` = idiomas activos del negocio). */
export function languageNotice(
  language: AppLanguage,
  enabledLanguages: readonly AppLanguage[],
): { copyToSpanish: boolean; willEnable: boolean } {
  return { copyToSpanish: language !== "es", willEnable: language !== "es" && !enabledLanguages.includes(language) };
}
