import "server-only";

import { cache } from "react";

import { getAllergens } from "@/lib/catalog/data";
import { mapAllergenOptions, mapMenuRows } from "@/lib/menu-editor/map-rows";
import type { AllergenOption, EditorCategory } from "@/lib/menu-editor/types";
import { getBusinessMenu } from "@/lib/menu/queries";

export type MenuEditorData = {
  categories: EditorCategory[];
  allergens: AllergenOption[];
};

/**
 * Carta completa del negocio para el editor (incluye categorías ocultas y platos agotados)
 * y el catálogo de alérgenos. La API limita la carta a los negocios de los que el usuario
 * es miembro. Memoizado por petición.
 */
export const loadMenuEditorData = cache(async (businessId: string): Promise<MenuEditorData> => {
  const [menu, allergens] = await Promise.all([getBusinessMenu(businessId), getAllergens()]);
  return {
    categories: mapMenuRows(menu.categories, menu.dishes),
    allergens: mapAllergenOptions(allergens),
  };
});
