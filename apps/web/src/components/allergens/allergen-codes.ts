import { normalizeAllergenCodes, isAllergenCode, type AllergenCode } from "@cartela/shared/allergens";

/**
 * Ordena y deduplica códigos según el orden oficial, descartando los desconocidos.
 * (`ALLERGEN_CODES`, `AllergenCode` e `isAllergenCode` vienen de `@cartela/shared/allergens`.)
 */
export function sortAllergenCodes(codes: readonly string[]): AllergenCode[] {
  return normalizeAllergenCodes(codes.filter(isAllergenCode));
}
