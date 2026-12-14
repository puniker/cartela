import type { BusinessSummary, Category as CategoryDto, Dish as DishDto, SessionUser } from "@cartela/shared";

import type { User } from "../domain/auth";
import type { Business } from "../domain/business";
import type { Category, Dish } from "../domain/menu";
import { centsToEuros } from "../domain/price";

/** Entidades de dominio → DTOs del contrato HTTP (snake_case, `@cartela/shared`). */

export function toSessionUser(user: User): SessionUser {
  return { id: user.id, email: user.email, email_verified: user.emailVerifiedAt !== null };
}

export function toBusinessSummary(business: Business): BusinessSummary {
  return {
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
    enabled_languages: [...business.enabledLanguages],
    plan: business.plan,
    is_published: business.isPublished,
    daily_reset_enabled: business.dailyResetEnabled,
  };
}

export function toCategoryDto(category: Category): CategoryDto {
  return {
    id: category.id,
    position: category.position,
    is_visible: category.isVisible,
    translations: category.translations,
  };
}

export function toDishDto(dish: Dish): DishDto {
  return {
    id: dish.id,
    category_id: dish.categoryId,
    position: dish.position,
    price: centsToEuros(dish.priceCents),
    image_path: dish.imagePath,
    is_available: dish.isAvailable,
    sold_out_at: dish.soldOutAt,
    translations: dish.translations,
    allergen_codes: [...dish.allergenCodes],
  };
}
