import {
  filterTranslations,
  isValidSlugFormat,
  normalizeSlug,
  type PublicMenuCategory,
  type PublicMenuDish,
  type PublicMenuResult,
} from "@cartela/shared";

import type { Dish } from "../../../domain/menu";
import { centsToEuros } from "../../../domain/price";
import type { AppContext } from "../../context";

/**
 * `GET /v1/public/menus/:slug` (basado en el antiguo `get_public_menu`, versión 20261113000001):
 * - slug con formato no válido → `not_found`;
 * - negocio publicado con ese slug → `ok` con categorías visibles y todos sus platos (los
 *   agotados con `is_available: false`), ordenados por `position, created_at, id`, alérgenos
 *   por `allergens.position` y traducciones filtradas por `enabled_languages`;
 * - negocio con ese slug y la carta oculta → `unpublished` con sus datos mínimos;
 * - slug antiguo de un negocio publicado → `redirect`;
 * - en otro caso → `not_found`.
 */
export async function getPublicMenu(ctx: AppContext, rawSlug: string): Promise<PublicMenuResult> {
  const slug = normalizeSlug(rawSlug);
  if (!isValidSlugFormat(slug)) return { status: "not_found" };

  return ctx.uow.run(async (repos) => {
    const business = await repos.publicMenu.findBusinessBySlug(slug);
    if (!business) {
      const redirectSlug = await repos.publicMenu.findPublishedRedirectSlug(slug);
      return redirectSlug ? { status: "redirect", redirect_slug: redirectSlug } : { status: "not_found" };
    }
    if (!business.isPublished) {
      return {
        status: "unpublished",
        business: {
          id: business.id,
          name: business.name,
          logo_path: business.logoPath,
          primary_color: business.primaryColor,
          default_language: business.defaultLanguage,
        },
      };
    }

    const languages = business.enabledLanguages;
    const { categories, dishes } = await repos.publicMenu.findVisibleMenu(business.id);

    const dishesByCategory = new Map<string, Dish[]>();
    for (const dish of dishes) {
      const list = dishesByCategory.get(dish.categoryId) ?? [];
      list.push(dish);
      dishesByCategory.set(dish.categoryId, list);
    }

    const toPublicDish = (dish: Dish): PublicMenuDish => ({
      id: dish.id,
      position: dish.position,
      price: centsToEuros(dish.priceCents),
      image_path: dish.imagePath,
      translations: filterTranslations(dish.translations, languages),
      allergens: [...dish.allergenCodes],
      is_available: dish.isAvailable,
    });

    const publicCategories: PublicMenuCategory[] = categories.map((category) => ({
      id: category.id,
      position: category.position,
      translations: filterTranslations(category.translations, languages),
      dishes: (dishesByCategory.get(category.id) ?? []).map(toPublicDish),
    }));

    return {
      status: "ok",
      business: {
        id: business.id,
        name: business.name,
        slug: business.slug,
        logo_path: business.logoPath,
        location: business.location,
        template_id: business.templateId,
        primary_color: business.primaryColor,
        accent_color: business.accentColor,
        background_color: business.backgroundColor,
        font_family: business.fontFamily,
        default_language: business.defaultLanguage,
        enabled_languages: [...languages],
      },
      categories: publicCategories,
    };
  });
}
