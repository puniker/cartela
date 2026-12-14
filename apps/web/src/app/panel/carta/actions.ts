"use server";

import { apiRoutes } from "@cartela/shared/api-routes";
import { isUuid } from "@cartela/shared/common";
import { isKeyInFolder, STORAGE_PREFIXES } from "@cartela/shared/images";
import type { BusinessSummary, Category, CreatedResponse, Dish } from "@cartela/shared/schemas";
import { refresh } from "next/cache";
import { cookies } from "next/headers";

import type { ActionResult } from "@/lib/actions";
import { apiFetch } from "@/lib/api/server";
import { SESSION_COOKIE } from "@/lib/cookies";
import { mapApiError, messageForCode } from "@/lib/errors";
import { normalizeCategoryFormValues, validateCategoryForm } from "@/lib/menu-editor/category-form";
import { normalizeDishFormValues, validateDishForm, type DishInput } from "@/lib/menu-editor/dish-form";
import { revalidateMenu } from "@/lib/menu/revalidate";

/*
 * Mutaciones del editor de carta. Todas:
 *   1. validan los datos (mismas reglas que el formulario) antes de llamar a la API,
 *   2. llaman a la API con la sesión del usuario; la API comprueba la membresía y el permiso
 *      `menu:write` y filtra SIEMPRE por `business_id` (no hace falta una llamada previa a
 *      `/v1/me`: así cada acción es una sola petición al servidor),
 *   3. si todo va bien, invalidan la carta pública (`revalidateMenu`) y refrescan el panel.
 * Nunca lanzan al cliente: devuelven `ActionResult` con el error en castellano.
 */

const VALIDATION_ERROR = "Revisa los campos marcados.";
const MAX_REORDER = 1000;

function fail(code: string): ActionResult<never> {
  return { ok: false, error: messageForCode(code) };
}

/** Comprobación barata antes de llamar a la API: id con formato y cookie de sesión presente. */
async function precheck(businessId: unknown): Promise<ActionResult<never> | null> {
  if (!isUuid(businessId)) return fail("not_member");
  if (!(await cookies()).get(SESSION_COOKIE)?.value) return fail("not_authenticated");
  return null;
}

/** Llama a la API; si falla, devuelve el error ya traducido. */
async function call<T>(path: string, init: Parameters<typeof apiFetch>[1]): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
  try {
    return { ok: true, data: await apiFetch<T>(path, init) };
  } catch (error) {
    return { ok: false, error: mapApiError(error) };
  }
}

function done(businessId: string): void {
  revalidateMenu(businessId);
  refresh();
}

function isUuidList(value: unknown): value is string[] {
  return Array.isArray(value) && value.length > 0 && value.length <= MAX_REORDER && value.every(isUuid);
}

function dishBody(input: DishInput) {
  return {
    category_id: input.categoryId,
    translations: input.translations,
    price: input.price,
    is_available: input.isAvailable,
    allergen_codes: input.allergens,
  };
}

function isDishImagePath(path: string, businessId: string, dishId: string): boolean {
  return isKeyInFolder(path, STORAGE_PREFIXES.dish_image, businessId, dishId.toLowerCase());
}

// ---------------------------------------------------------------------------
// Categorías
// ---------------------------------------------------------------------------

export async function createCategoryAction(businessId: string, rawValues: unknown): Promise<ActionResult<{ id: string }>> {
  const denied = await precheck(businessId);
  if (denied) return denied;
  const parsed = validateCategoryForm(normalizeCategoryFormValues(rawValues));
  if (!parsed.ok) return { ok: false, error: VALIDATION_ERROR, fieldErrors: parsed.fieldErrors };

  const result = await call<CreatedResponse>(apiRoutes.categories(businessId), {
    method: "POST",
    body: { translations: parsed.data.translations, is_visible: parsed.data.isVisible },
  });
  if (!result.ok) return result;

  done(businessId);
  return { ok: true, data: { id: result.data.id } };
}

export async function updateCategoryAction(
  businessId: string,
  categoryId: string,
  rawValues: unknown,
): Promise<ActionResult> {
  const denied = await precheck(businessId);
  if (denied) return denied;
  if (!isUuid(categoryId)) return fail("category_not_found");
  const parsed = validateCategoryForm(normalizeCategoryFormValues(rawValues));
  if (!parsed.ok) return { ok: false, error: VALIDATION_ERROR, fieldErrors: parsed.fieldErrors };

  const result = await call<Category>(apiRoutes.category(businessId, categoryId), {
    method: "PATCH",
    body: { translations: parsed.data.translations, is_visible: parsed.data.isVisible },
  });
  if (!result.ok) return result;

  done(businessId);
  return { ok: true };
}

export async function setCategoryVisibilityAction(
  businessId: string,
  categoryId: string,
  isVisible: boolean,
): Promise<ActionResult> {
  const denied = await precheck(businessId);
  if (denied) return denied;
  if (!isUuid(categoryId) || typeof isVisible !== "boolean") return fail("category_not_found");

  const result = await call<Category>(apiRoutes.category(businessId, categoryId), {
    method: "PATCH",
    body: { is_visible: isVisible },
  });
  if (!result.ok) return result;

  done(businessId);
  return { ok: true };
}

/** Borra la categoría y (en cascada) sus platos; la API borra también sus fotos. */
export async function deleteCategoryAction(businessId: string, categoryId: string): Promise<ActionResult> {
  const denied = await precheck(businessId);
  if (denied) return denied;
  if (!isUuid(categoryId)) return fail("category_not_found");

  const result = await call<void>(apiRoutes.category(businessId, categoryId), { method: "DELETE" });
  if (!result.ok) return result;

  done(businessId);
  return { ok: true };
}

/** `ids` = todas las categorías del negocio en el nuevo orden (position = índice). */
export async function reorderCategoriesAction(businessId: string, ids: string[]): Promise<ActionResult> {
  const denied = await precheck(businessId);
  if (denied) return denied;
  if (!isUuidList(ids)) return fail("invalid_ids");

  const result = await call<void>(apiRoutes.categoriesOrder(businessId), { method: "PUT", body: { ids } });
  if (!result.ok) return result;

  done(businessId);
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Platos
// ---------------------------------------------------------------------------

/**
 * Crea el plato con sus alérgenos en una sola operación (sin foto: la foto se sube después
 * con ticket a `dish-images/{business_id}/{dish_id}/…` y se guarda con `setDishImageAction`).
 */
export async function createDishAction(businessId: string, rawValues: unknown): Promise<ActionResult<{ id: string }>> {
  const denied = await precheck(businessId);
  if (denied) return denied;
  const parsed = validateDishForm(normalizeDishFormValues(rawValues));
  if (!parsed.ok) return { ok: false, error: VALIDATION_ERROR, fieldErrors: parsed.fieldErrors };

  const result = await call<CreatedResponse>(apiRoutes.dishes(businessId), {
    method: "POST",
    body: dishBody(parsed.data),
  });
  if (!result.ok) return result;

  done(businessId);
  return { ok: true, data: { id: result.data.id } };
}

/**
 * Actualiza el plato (datos y alérgenos en una sola operación; al cambiar de categoría va al
 * final de la nueva). `imagePath`: `undefined` = no tocar la foto; `null` = quitarla;
 * string = nueva clave ya subida (debe estar en `dish-images/{business_id}/{dish_id}/`).
 * La API borra la foto anterior.
 */
export async function updateDishAction(
  businessId: string,
  dishId: string,
  rawValues: unknown,
  imagePath?: string | null,
): Promise<ActionResult> {
  const denied = await precheck(businessId);
  if (denied) return denied;
  if (!isUuid(dishId)) return fail("dish_not_found");
  const parsed = validateDishForm(normalizeDishFormValues(rawValues));
  if (!parsed.ok) return { ok: false, error: VALIDATION_ERROR, fieldErrors: parsed.fieldErrors };
  if (typeof imagePath === "string" && !isDishImagePath(imagePath, businessId, dishId)) {
    return { ok: false, error: "La ruta de la foto no es válida." };
  }

  const result = await call<Dish>(apiRoutes.dish(businessId, dishId), {
    method: "PATCH",
    body: dishBody(parsed.data),
  });
  if (!result.ok) return result;

  if (imagePath !== undefined && imagePath !== result.data.image_path) {
    const image = await call<Dish>(apiRoutes.dishImage(businessId, dishId), {
      method: "PUT",
      body: { path: imagePath },
    });
    if (!image.ok) {
      done(businessId);
      return { ok: false, error: `Se ha guardado el plato, pero no la foto: ${image.error}` };
    }
  }

  done(businessId);
  return { ok: true };
}

/** Guarda la foto de un plato (o la quita con `null`). La API borra la anterior. */
export async function setDishImageAction(
  businessId: string,
  dishId: string,
  imagePath: string | null,
): Promise<ActionResult> {
  const denied = await precheck(businessId);
  if (denied) return denied;
  if (!isUuid(dishId)) return fail("dish_not_found");
  if (imagePath !== null && (typeof imagePath !== "string" || !isDishImagePath(imagePath, businessId, dishId))) {
    return { ok: false, error: "La ruta de la foto no es válida." };
  }

  const result = await call<Dish>(apiRoutes.dishImage(businessId, dishId), {
    method: "PUT",
    body: { path: imagePath },
  });
  if (!result.ok) return result;

  done(businessId);
  return { ok: true };
}

/** "Se ha acabado": cambio rápido de disponibilidad (el cliente lo aplica de forma optimista). */
export async function setDishAvailabilityAction(
  businessId: string,
  dishId: string,
  isAvailable: boolean,
): Promise<ActionResult> {
  const denied = await precheck(businessId);
  if (denied) return denied;
  if (!isUuid(dishId) || typeof isAvailable !== "boolean") return fail("dish_not_found");

  const result = await call<Dish>(apiRoutes.dish(businessId, dishId), {
    method: "PATCH",
    body: { is_available: isAvailable },
  });
  if (!result.ok) return result;

  done(businessId);
  return { ok: true };
}

/** Borra el plato; la API borra también su foto. */
export async function deleteDishAction(businessId: string, dishId: string): Promise<ActionResult> {
  const denied = await precheck(businessId);
  if (denied) return denied;
  if (!isUuid(dishId)) return fail("dish_not_found");

  const result = await call<void>(apiRoutes.dish(businessId, dishId), { method: "DELETE" });
  if (!result.ok) return result;

  done(businessId);
  return { ok: true };
}

/** `ids` = todos los platos de la categoría en el nuevo orden (position = índice). */
export async function reorderDishesAction(
  businessId: string,
  categoryId: string,
  ids: string[],
): Promise<ActionResult> {
  const denied = await precheck(businessId);
  if (denied) return denied;
  if (!isUuid(categoryId)) return fail("category_not_found");
  if (!isUuidList(ids)) return fail("invalid_ids");

  const result = await call<void>(apiRoutes.categoryDishesOrder(businessId, categoryId), {
    method: "PUT",
    body: { ids },
  });
  if (!result.ok) return result;

  done(businessId);
  return { ok: true };
}

/**
 * Duplica el plato (spec rediseno-v4 D11): la API crea la copia justo debajo del original, con
 * «(copia)» en el nombre en castellano, la foto copiada a su propia clave y los mismos alérgenos.
 */
export async function duplicateDishAction(businessId: string, dishId: string): Promise<ActionResult<{ id: string }>> {
  const denied = await precheck(businessId);
  if (denied) return denied;
  if (!isUuid(dishId)) return fail("dish_not_found");

  const result = await call<Dish>(apiRoutes.dishDuplicate(businessId, dishId), { method: "POST" });
  if (!result.ok) return result;

  done(businessId);
  return { ok: true, data: { id: result.data.id } };
}

// ---------------------------------------------------------------------------
// Negocio: reinicio diario de agotados
// ---------------------------------------------------------------------------

/**
 * «Volver a poner todo disponible cada mañana a las 6:00» (`daily_reset_enabled`, spec
 * rediseno-v4 D4). Es disponibilidad de la carta: la API exige `menu:write` (también personal).
 */
export async function setDailyResetAction(businessId: string, enabled: boolean): Promise<ActionResult<{ enabled: boolean }>> {
  const denied = await precheck(businessId);
  if (denied) return denied;
  if (typeof enabled !== "boolean") return fail("validation_failed");

  const result = await call<BusinessSummary>(apiRoutes.businessDailyReset(businessId), {
    method: "PUT",
    body: { daily_reset_enabled: enabled },
  });
  if (!result.ok) return result;

  done(businessId);
  return { ok: true, data: { enabled: result.data.daily_reset_enabled } };
}

