import type { MenuFont } from "@cartela/shared/business";
import type { AppLanguage } from "@cartela/shared/languages";

import type { Translations } from "@/lib/i18n/translations";

/**
 * Respuesta normalizada de `GET /v1/public/menus/:slug` (misma forma que el antiguo
 * `get_public_menu`). En camelCase: no confundir con `PublicMenuResult` de `@cartela/shared`.
 * Todo es serializable: se guarda tal cual en la caché de `'use cache'`.
 */
export type PublicMenuBusiness = {
  id: string;
  name: string;
  slug: string;
  logoPath: string | null;
  location: string | null;
  /** Tal cual llega de la API; la plantilla efectiva la decide `resolveMenuTemplate`. */
  templateId: string;
  primaryColor: string;
  /** `#RRGGBB` en mayúsculas o `null` (= automático: el color principal). */
  accentColor: string | null;
  /** `#RRGGBB` en mayúsculas o `null` (= automático: fondos neutros de cada tema). */
  backgroundColor: string | null;
  /** Tipografía de los títulos o `null` (= la de la plantilla). */
  fontFamily: MenuFont | null;
  defaultLanguage: AppLanguage;
  /** Ordenados según el enum y siempre con `es`. */
  enabledLanguages: AppLanguage[];
};

export type PublicMenuDish = {
  id: string;
  position: number;
  /** EUR; `null` = "según mercado". */
  price: number | null;
  imagePath: string | null;
  translations: Translations;
  /** Códigos del catálogo de alérgenos (sin duplicados). */
  allergens: string[];
  /**
   * Agotado (`is_available: false` de la API): las plantillas lo pintan con «Agotado» y la foto
   * apagada (spec rediseno-v4). `normalizePublicMenu` lo rellena siempre; es opcional para los
   * datos de ejemplo (`lib/design/sample-menu.ts`), donde ausente = disponible.
   */
  soldOut?: boolean;
};

export type PublicMenuCategory = {
  id: string;
  position: number;
  translations: Translations;
  dishes: PublicMenuDish[];
};

export type PublicMenu = {
  business: PublicMenuBusiness;
  categories: PublicMenuCategory[];
};

/**
 * Datos mínimos de un negocio con la carta oculta (`status: "unpublished"`, plan §6.5): lo justo
 * para la pantalla «Carta no disponible». `id` sirve para etiquetar la caché con `menu:<id>`.
 */
export type PublicMenuUnpublishedBusiness = {
  id: string;
  name: string;
  logoPath: string | null;
  /** Tal cual llega de la API (se normaliza al derivar los colores). */
  primaryColor: string;
  defaultLanguage: AppLanguage;
};

export type PublicMenuResult =
  | { status: "ok"; menu: PublicMenu }
  | { status: "unpublished"; business: PublicMenuUnpublishedBusiness }
  | { status: "redirect"; redirectSlug: string }
  | { status: "not_found" };

/** Entrada del catálogo de alérgenos (textos fijos por idioma). */
export type AllergenCatalogEntry = {
  code: string;
  position: number;
  texts: Partial<Record<AppLanguage, string>>;
};
