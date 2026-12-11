import {
  CATEGORY_TRANSLATION_FIELDS,
  DISH_TRANSLATION_FIELDS,
  isValidTranslations,
  type CategoryTranslations,
  type DishTranslations,
} from "@cartela/shared";

import { DomainError } from "./errors";

/** Defensa en profundidad: los casos de uso vuelven a validar lo que guardan. */
export function assertCategoryTranslations(value: unknown): CategoryTranslations {
  if (!isValidTranslations(value, CATEGORY_TRANSLATION_FIELDS)) {
    throw new DomainError("translations_invalid", "Las traducciones de la categoría no son válidas.");
  }
  return value;
}

export function assertDishTranslations(value: unknown): DishTranslations {
  if (!isValidTranslations(value, DISH_TRANSLATION_FIELDS)) {
    throw new DomainError("translations_invalid", "Las traducciones del plato no son válidas.");
  }
  return value;
}
