import { BASE_LANGUAGE, isAppLanguage } from "@cartela/shared/languages";
import type { BusinessMenuResponse, BusinessSummary } from "@cartela/shared/schemas";
import { filterTranslations } from "@cartela/shared/translations";

import { sortLanguages } from "@/lib/i18n/resolve-language";

import { normalizePublicMenu } from "./normalize";
import type { PublicMenu } from "./types";

/**
 * Carta del panel (`GET /v1/businesses/:id/menu`, con categorías ocultas y platos agotados) →
 * la misma `PublicMenu` que daría `GET /v1/public/menus/:slug` para este negocio, aunque no esté
 * publicado. Para la vista previa de Diseño (specs/plantillas-carta-v2/spec.md §8.1). Puro.
 *
 * Igual que la API (apps/api/src/application/use-cases/public-menu/get-public-menu.ts):
 * - solo categorías visibles y todos sus platos: los agotados con `is_available: false`, que la
 *   carta pinta con «Agotado» (plan §6.5), igual que la carta real;
 * - orden por `position` (estable: a igual posición, el de la API, `created_at, id`);
 * - traducciones filtradas por `enabled_languages` (siempre con `es`).
 * El resultado pasa por `normalizePublicMenu`, la misma normalización que la carta pública.
 */
export function toPreviewPublicMenu(business: BusinessSummary, menu: BusinessMenuResponse): PublicMenu {
  const languages = sortLanguages([BASE_LANGUAGE, ...(business.enabled_languages ?? []).filter(isAppLanguage)]);
  const visibleCategories = menu.categories.filter((category) => category.is_visible);
  const visibleIds = new Set(visibleCategories.map((category) => category.id));

  const dishesByCategory = new Map<string, unknown[]>();
  for (const dish of menu.dishes) {
    if (!visibleIds.has(dish.category_id)) continue;
    const list = dishesByCategory.get(dish.category_id) ?? [];
    list.push({
      id: dish.id,
      position: dish.position,
      price: dish.price,
      image_path: dish.image_path,
      translations: filterTranslations(dish.translations, languages),
      allergens: [...dish.allergen_codes],
      is_available: dish.is_available,
    });
    dishesByCategory.set(dish.category_id, list);
  }

  const result = normalizePublicMenu({
    status: "ok",
    business: {
      id: business.id,
      name: business.name,
      slug: business.slug,
      logo_path: business.logo_path,
      location: business.location,
      template_id: business.template_id,
      primary_color: business.primary_color,
      accent_color: business.accent_color,
      background_color: business.background_color,
      font_family: business.font_family,
      default_language: business.default_language,
      enabled_languages: languages,
    },
    categories: visibleCategories.map((category) => ({
      id: category.id,
      position: category.position,
      translations: filterTranslations(category.translations, languages),
      dishes: dishesByCategory.get(category.id) ?? [],
    })),
  });

  // Solo ocurre con un negocio sin id, nombre o slug: la sesión siempre los trae.
  if (result.status !== "ok") throw new Error("Negocio no válido para la vista previa.");
  return result.menu;
}
