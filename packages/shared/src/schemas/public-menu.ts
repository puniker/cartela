import { z } from "zod";

import type { AllergenCode } from "../allergens";
import type { MenuFont } from "../business";
import type { AppLanguage } from "../languages";
import type { CategoryTranslations, DishTranslations } from "../translations";

/**
 * `GET /v1/public/menus/:slug` (siempre 200), basado en el antiguo `get_public_menu`
 * (docs/contrato-datos.md §2.6 y migración 20261113000001):
 * - `ok`: negocio publicado, categorías visibles y TODOS sus platos; los agotados llegan con
 *   `is_available: false` (rediseño v4: se pintan con «Agotado» y la foto apagada).
 * - `unpublished`: el negocio existe con ese slug pero tiene la carta oculta
 *   (`is_published = 0`); solo trae lo necesario para pintar «Carta no disponible».
 * - `redirect`: el slug es antiguo y el negocio actual está publicado.
 * - `not_found`: no existe, slug no válido o slug antiguo de un negocio no publicado.
 * - Orden `position, created_at, id`; alérgenos por `allergens.position`.
 * - `translations` solo con los idiomas de `enabled_languages` (`{}` si no queda ninguno).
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
  /** `false` = agotado. No se expone `sold_out_at` (solo panel). */
  is_available: boolean;
};

export type PublicMenuCategory = {
  id: string;
  position: number;
  translations: CategoryTranslations;
  dishes: PublicMenuDish[];
};

/**
 * Datos mínimos de un negocio con la carta oculta (estado «Carta no disponible»). Nada más:
 * ni ubicación, ni plantilla, ni idiomas activos, ni la carta. `id` es para que la web etiquete
 * la caché con `menu:<business_id>` y al volver a publicar se invalide con `revalidateMenu`.
 */
export type PublicMenuUnpublishedBusiness = {
  id: string;
  name: string;
  logo_path: string | null;
  primary_color: string;
  default_language: AppLanguage;
};

export type PublicMenuResult =
  | { status: "ok"; business: PublicMenuBusiness; categories: PublicMenuCategory[] }
  | { status: "unpublished"; business: PublicMenuUnpublishedBusiness }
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
