/**
 * Los 14 alérgenos obligatorios (Reglamento UE 1169/2011, anexo II) en el orden de
 * `allergens.position` del seed. Catálogo fijo: sus textos viven en la BD, nunca se
 * editan ni se traducen automáticamente.
 */
export const ALLERGEN_CODES = [
  "gluten",
  "crustaceans",
  "eggs",
  "fish",
  "peanuts",
  "soy",
  "milk",
  "tree_nuts",
  "celery",
  "mustard",
  "sesame",
  "sulphites",
  "lupin",
  "molluscs",
] as const;

export type AllergenCode = (typeof ALLERGEN_CODES)[number];

export function isAllergenCode(value: unknown): value is AllergenCode {
  return typeof value === "string" && (ALLERGEN_CODES as readonly string[]).includes(value);
}

/** Quita duplicados y ordena según el orden oficial. */
export function normalizeAllergenCodes(codes: readonly AllergenCode[]): AllergenCode[] {
  const set = new Set<AllergenCode>(codes);
  return ALLERGEN_CODES.filter((code) => set.has(code));
}
