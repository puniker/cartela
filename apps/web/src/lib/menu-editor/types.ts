import type { AllergenCode } from "@cartela/shared/allergens";
import type { AppLanguage } from "@cartela/shared/languages";

import type { Translations } from "@/lib/i18n/translations";

/** Plato tal y como lo usa el editor del panel (incluye los no disponibles). */
export type EditorDish = {
  id: string;
  categoryId: string;
  position: number;
  /** EUR; `null` = "según mercado". */
  price: number | null;
  imagePath: string | null;
  isAvailable: boolean;
  /** ISO-8601 UTC: desde cuándo está agotado (`null` si está disponible o no se sabe). */
  soldOutAt: string | null;
  translations: Translations;
  allergens: AllergenCode[];
};

/** Categoría con sus platos ordenados por `position`. */
export type EditorCategory = {
  id: string;
  position: number;
  isVisible: boolean;
  translations: Translations;
  dishes: EditorDish[];
};

/**
 * Opción del selector de alérgenos: texto fijo en castellano de la tabla `allergens` (`label`)
 * y sus textos oficiales en los 8 idiomas (`texts`, para la vista previa del plato).
 */
export type AllergenOption = { code: AllergenCode; label: string; texts: Partial<Record<AppLanguage, string>> };

/** Datos comunes que necesita cualquier pantalla del editor. */
export type EditorContext = {
  businessId: string;
  /** Idiomas a mostrar en las pestañas (habilitados en el negocio, en orden canónico, con `es` primero). */
  languages: AppLanguage[];
};
