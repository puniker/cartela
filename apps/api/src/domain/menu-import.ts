import {
  BASE_LANGUAGE,
  IMPORT_MAX_CATEGORIES,
  IMPORT_MAX_DISHES,
  MAX_PRICE,
  TRANSLATION_DESCRIPTION_MAX_LENGTH,
  TRANSLATION_NAME_MAX_LENGTH,
  isAllergenCode,
  isAppLanguage,
  normalizeAllergenCodes,
  type AllergenCode,
  type AppLanguage,
  type CategoryTranslations,
  type DishTranslations,
  type ImportProposal,
  type ImportProposalCategory,
  type ImportProposalDish,
} from "@cartela/shared";
import { z } from "zod";

/**
 * Forma que se pide a la IA. Es permisiva a propósito (idioma y alérgenos como texto libre,
 * precios opcionales): lo que no sirva lo descarta `normalizeAiProposal`. Una respuesta que ni
 * siquiera tenga esta estructura es un fallo del proveedor.
 */
export const aiMenuSchema = z.object({
  language: z.string().nullish(),
  categories: z.array(
    z.object({
      name: z.string().nullish(),
      dishes: z.array(
        z.object({
          name: z.string().nullish(),
          description: z.string().nullish(),
          price_cents: z.number().nullish(),
          prices_cents: z.array(z.number()).nullish(),
          allergens: z.array(z.string()).nullish(),
        }),
      ),
    }),
  ),
});
export type AiMenu = z.output<typeof aiMenuSchema>;

const MAX_PRICE_CENTS = Math.round(MAX_PRICE * 100);

/** Nombre de la categoría cuando la IA devuelve platos sin ella. */
export const FALLBACK_CATEGORY_NAME = "Otros";

function truncate(value: string, max: number): string {
  const chars = [...value];
  return chars.length <= max ? value : chars.slice(0, max).join("").trimEnd();
}

function isPriceCents(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= MAX_PRICE_CENTS;
}

export function formatEuros(cents: number): string {
  return `${(cents / 100).toFixed(2).replace(".", ",")} €`;
}

/** Precios legibles en orden de aparición (`price_cents` primero, sin repetir el mismo orden). */
function pricesOf(dish: { price_cents?: number | null | undefined; prices_cents?: number[] | null | undefined }): number[] {
  const own = isPriceCents(dish.price_cents) ? [dish.price_cents] : [];
  const list = (dish.prices_cents ?? []).filter(isPriceCents);
  // `price_cents` suele repetirse como primer elemento de `prices_cents`.
  if (own.length > 0 && list[0] === own[0]) list.shift();
  return [...own, ...list];
}

function normalizeDish(raw: AiMenu["categories"][number]["dishes"][number]): ImportProposalDish | null {
  const name = truncate(raw.name?.trim() ?? "", TRANSLATION_NAME_MAX_LENGTH);
  if (name === "") return null;

  const [first, ...others] = pricesOf(raw);
  let description = raw.description?.trim() ?? "";
  if (others.length > 0) {
    const extra = `Otros precios: ${others.map(formatEuros).join(", ")}`;
    description = description === "" ? extra : `${description}\n${extra}`;
  }
  description = truncate(description, TRANSLATION_DESCRIPTION_MAX_LENGTH);

  const allergens = (raw.allergens ?? []).map((code) => code.trim().toLowerCase()).filter(isAllergenCode);

  return {
    name,
    description: description === "" ? null : description,
    price_cents: first ?? null,
    allergens: normalizeAllergenCodes(allergens as AllergenCode[]),
  };
}

/**
 * Propuesta a partir de lo que devuelve la IA: recorta espacios, trunca nombres (≤150) y
 * descripciones (≤1000), descarta platos sin nombre y categorías vacías, deja solo alérgenos
 * del catálogo, toma el primer precio (el resto va al final de la descripción) y limita a 40
 * categorías y 400 platos (`truncated`). Un idioma desconocido es `es`.
 */
export function normalizeAiProposal(raw: AiMenu): ImportProposal {
  const language: AppLanguage = isAppLanguage(raw.language?.trim().toLowerCase())
    ? (raw.language!.trim().toLowerCase() as AppLanguage)
    : BASE_LANGUAGE;

  const categories: ImportProposalCategory[] = [];
  let dishCount = 0;
  let truncated = false;

  for (const rawCategory of raw.categories) {
    const dishes: ImportProposalDish[] = [];
    for (const rawDish of rawCategory.dishes) {
      const dish = normalizeDish(rawDish);
      if (dish) dishes.push(dish);
    }
    if (dishes.length === 0) continue;

    if (categories.length >= IMPORT_MAX_CATEGORIES || dishCount >= IMPORT_MAX_DISHES) {
      truncated = true;
      continue;
    }
    const room = IMPORT_MAX_DISHES - dishCount;
    if (dishes.length > room) truncated = true;
    const kept = dishes.slice(0, room);
    dishCount += kept.length;

    const name = truncate(rawCategory.name?.trim() ?? "", TRANSLATION_NAME_MAX_LENGTH);
    categories.push({ name: name === "" ? FALLBACK_CATEGORY_NAME : name, dishes: kept });
  }

  return { language, categories, truncated };
}

/**
 * Traducciones guardadas de un texto importado: en el idioma elegido y, si no es castellano,
 * también en `es` como base provisional (`es.name` es obligatorio).
 */
export function importedCategoryTranslations(language: AppLanguage, name: string): CategoryTranslations {
  return language === BASE_LANGUAGE ? { es: { name } } : { [language]: { name }, es: { name } };
}

export function importedDishTranslations(
  language: AppLanguage,
  name: string,
  description: string | null,
): DishTranslations {
  const entry = { name, description };
  return language === BASE_LANGUAGE ? { es: entry } : { [language]: entry, es: { ...entry } };
}
