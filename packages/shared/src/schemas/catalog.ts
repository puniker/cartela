import type { AllergenCode } from "../allergens";
import type { AppLanguage } from "../languages";

/** `GET /v1/catalog/templates`, por `position`. */
export type Template = {
  id: string;
  name: string;
  description: string | null;
  is_premium: boolean;
  position: number;
};

/** `GET /v1/catalog/allergens`, por `position`. `texts` trae siempre los 8 idiomas. */
export type Allergen = {
  code: AllergenCode;
  icon: string;
  position: number;
  texts: Record<AppLanguage, string>;
};
