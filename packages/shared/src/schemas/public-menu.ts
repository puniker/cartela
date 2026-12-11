import { z } from "zod";

import type { AllergenCode } from "../allergens";
import type { MenuFont } from "../business";
import type { AppLanguage } from "../languages";
import type { CategoryTranslations, DishTranslations } from "../translations";

/**
 * `GET /v1/public/menus/:slug` (siempre 200): misma forma que el antiguo `get_public_menu`
 * (docs/contrato-datos.md §2.6 y migración 20261113000001).
 * - Solo negocios publicados, categorías visibles y platos disponibles.
 * - Orden `position, created_at, id`; alérgenos por `allergens.position`.
 * - `translations` solo con los idiomas de `enabled_languages` (`{}` si no queda ninguno).
 * - `redirect` solo si el slug es antiguo y el negocio actual está publicado.
 */
export type PublicMenuBusiness = {
  id: string;
  name: string;
  slug: string;
  logo_path: string | null;
  location: string | null;
  template_id: string;
  primary_color: string;
  /** `null` = automático (el color principal). */
  accent_color: string | null;
  /** `null` = automático (fondos del tema). */
  background_color: string | null;
  /** `null` = automático (la tipografía de la plantilla). */
  font_family: MenuFont | null;
  default_language: AppLanguage;
  enabled_languages: AppLanguage[];
};

export type PublicMenuDish = {
  id: string;
  position: number;
  price: number | null;
  image_path: string | null;
  translations: DishTranslations;
  allergens: AllergenCode[];
};

export type PublicMenuCategory = {
  id: string;
  position: number;
  translations: CategoryTranslations;
  dishes: PublicMenuDish[];
};

export type PublicMenuResult =
  | { status: "ok"; business: PublicMenuBusiness; categories: PublicMenuCategory[] }
  | { status: "redirect"; redirect_slug: string }
  | { status: "not_found" };

/**
 * `:slug` de la carta pública. No se valida el formato aquí: un slug no válido es
 * `{ status: "not_found" }` (200), igual que en `get_public_menu`.
 */
export const publicMenuParamsSchema = z.object({
  slug: z.string().max(200),
});
export type PublicMenuParams = z.input<typeof publicMenuParamsSchema>;
