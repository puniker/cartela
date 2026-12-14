import { z } from "zod";

import type { AllergenCode } from "../allergens";
import type { CategoryTranslations, DishTranslations } from "../translations";
import { allergenCodesSchema, categoryTranslationsSchema, dishTranslationsSchema } from "./fields";
import { priceSchema, reorderRequestSchema, setImagePathRequestSchema, uuidSchema } from "./common";

// -----------------------------------------------------------------------------
// Tipos de respuesta
// -----------------------------------------------------------------------------

export type Category = {
  id: string;
  position: number;
  is_visible: boolean;
  translations: CategoryTranslations;
};

export type Dish = {
  id: string;
  category_id: string;
  position: number;
  /** Euros con 2 decimales; `null` = "según mercado". */
  price: number | null;
  /** Clave completa: `dish-images/{business_id}/{dish_id}/…`. */
  image_path: string | null;
  is_available: boolean;
  /**
   * ISO-8601 UTC: desde cuándo está agotado. `null` si está disponible. La fija la API al pasar
   * `is_available` a `false` y la quita al volver a `true` (y el reinicio diario).
   */
  sold_out_at: string | null;
  translations: DishTranslations;
  /** Sin duplicados, en el orden oficial. */
  allergen_codes: AllergenCode[];
};

/** `GET /v1/businesses/:businessId/menu`: ordenados por `position, created_at, id`. */
export type BusinessMenuResponse = { categories: Category[]; dishes: Dish[] };

/** `POST …/categories` y `POST …/dishes` (201). `POST …/dishes/:dishId/duplicate` devuelve el `Dish` nuevo. */
export type CreatedResponse = { id: string };

// -----------------------------------------------------------------------------
// Params
// -----------------------------------------------------------------------------

export const categoryParamsSchema = z.object({
  businessId: uuidSchema("not_member"),
  categoryId: uuidSchema("category_not_found"),
});
export type CategoryParams = z.input<typeof categoryParamsSchema>;

export const dishParamsSchema = z.object({
  businessId: uuidSchema("not_member"),
  dishId: uuidSchema("dish_not_found"),
});
export type DishParams = z.input<typeof dishParamsSchema>;

// -----------------------------------------------------------------------------
// Categorías
// -----------------------------------------------------------------------------

/** `POST …/categories`: va al final (posición = última + 1). */
export const createCategoryRequestSchema = z.object({
  translations: categoryTranslationsSchema,
  is_visible: z.boolean().optional(),
});
export type CreateCategoryRequest = z.input<typeof createCategoryRequestSchema>;

export const updateCategoryRequestSchema = z.object({
  translations: categoryTranslationsSchema.optional(),
  is_visible: z.boolean().optional(),
});
export type UpdateCategoryRequest = z.input<typeof updateCategoryRequestSchema>;

/** `PUT …/categories/order`: `ids` debe ser exactamente el conjunto actual (si no, `invalid_ids`). */
export const reorderCategoriesRequestSchema = reorderRequestSchema;
export type ReorderCategoriesRequest = z.input<typeof reorderCategoriesRequestSchema>;

// -----------------------------------------------------------------------------
// Platos
// -----------------------------------------------------------------------------

/** `POST …/dishes`: va al final de su categoría. */
export const createDishRequestSchema = z.object({
  category_id: uuidSchema("category_not_found"),
  translations: dishTranslationsSchema,
  price: priceSchema,
  is_available: z.boolean().optional(),
  allergen_codes: allergenCodesSchema,
});
export type CreateDishRequest = z.input<typeof createDishRequestSchema>;

/** `PATCH …/dishes/:dishId`: al cambiar de categoría va al final de la nueva. */
export const updateDishRequestSchema = z.object({
  category_id: uuidSchema("category_not_found").optional(),
  translations: dishTranslationsSchema.optional(),
  price: priceSchema.optional(),
  is_available: z.boolean().optional(),
  allergen_codes: allergenCodesSchema.optional(),
});
export type UpdateDishRequest = z.input<typeof updateDishRequestSchema>;

/** `PUT …/dishes/:dishId/image`: la clave debe estar en `dish-images/{businessId}/{dishId}/` y existir. */
export const setDishImageRequestSchema = setImagePathRequestSchema;
export type SetDishImageRequest = z.input<typeof setDishImageRequestSchema>;

/** `PUT …/categories/:categoryId/dishes/order`. */
export const reorderDishesRequestSchema = reorderRequestSchema;
export type ReorderDishesRequest = z.input<typeof reorderDishesRequestSchema>;
