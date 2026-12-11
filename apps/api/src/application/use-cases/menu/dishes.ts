import type {
  CreatedResponse,
  Dish as DishDto,
  createDishRequestSchema,
  updateDishRequestSchema,
} from "@cartela/shared";
import type { z } from "zod";

import { AuthorizationPolicy } from "../../../domain/authorization";
import { DomainError } from "../../../domain/errors";
import { isSameIdSet, nextPosition, type DishChanges } from "../../../domain/menu";
import { eurosToCents } from "../../../domain/price";
import { isDishImageKeyOf } from "../../../domain/storage-keys";
import { assertDishTranslations } from "../../../domain/translations";
import type { AppContext, TenantContext } from "../../context";
import { toDishDto } from "../../mappers";
import type { Repositories } from "../../ports";
import { deleteFilesQuietly } from "../../services/files";

function dishNotFound(): DomainError {
  return new DomainError("dish_not_found", "El plato no existe.");
}

function categoryNotFound(): DomainError {
  return new DomainError("category_not_found", "La categoría no existe.");
}

async function loadDish(repos: Repositories, businessId: string, dishId: string): Promise<DishDto> {
  const dish = await repos.dishes.findById(businessId, dishId);
  if (!dish) throw dishNotFound();
  return toDishDto(dish);
}

/** `GET …/dishes/:dishId`. */
export async function getDish(ctx: AppContext, tenant: TenantContext, dishId: string): Promise<DishDto> {
  AuthorizationPolicy.assert(tenant.role, "menu:read");
  return ctx.uow.run((repos) => loadDish(repos, tenant.businessId, dishId));
}

/** `POST …/dishes`: la categoría debe ser del negocio; va al final de ella. */
export async function createDish(
  ctx: AppContext,
  tenant: TenantContext,
  input: z.output<typeof createDishRequestSchema>,
): Promise<CreatedResponse> {
  AuthorizationPolicy.assert(tenant.role, "menu:write");
  const translations = assertDishTranslations(input.translations);
  const now = ctx.clock.now().toISOString();
  const { businessId } = tenant;

  return ctx.uow.run(async (repos) => {
    if (!(await repos.categories.findById(businessId, input.category_id))) throw categoryNotFound();
    const id = ctx.ids.uuid();
    await repos.dishes.insert(businessId, {
      id,
      businessId,
      categoryId: input.category_id,
      position: nextPosition(await repos.dishes.maxPosition(businessId, input.category_id)),
      priceCents: eurosToCents(input.price),
      imagePath: null,
      isAvailable: input.is_available ?? true,
      translations,
      allergenCodes: input.allergen_codes,
      createdAt: now,
      updatedAt: now,
    });
    return { id };
  });
}

/** `PATCH …/dishes/:dishId`: al cambiar de categoría va al final de la nueva. */
export async function updateDish(
  ctx: AppContext,
  tenant: TenantContext,
  dishId: string,
  input: z.output<typeof updateDishRequestSchema>,
): Promise<DishDto> {
  AuthorizationPolicy.assert(tenant.role, "menu:write");
  const now = ctx.clock.now().toISOString();
  const { businessId } = tenant;
  const translations = input.translations === undefined ? undefined : assertDishTranslations(input.translations);

  return ctx.uow.run(async (repos) => {
    const current = await repos.dishes.findById(businessId, dishId);
    if (!current) throw dishNotFound();

    const changes: DishChanges = {};
    if (translations !== undefined) changes.translations = translations;
    if (input.price !== undefined) changes.priceCents = eurosToCents(input.price);
    if (input.is_available !== undefined) changes.isAvailable = input.is_available;

    if (input.category_id !== undefined && input.category_id !== current.categoryId) {
      if (!(await repos.categories.findById(businessId, input.category_id))) throw categoryNotFound();
      changes.categoryId = input.category_id;
      changes.position = nextPosition(await repos.dishes.maxPosition(businessId, input.category_id));
    }

    // `update` siempre renueva `updated_at`, también si solo cambian los alérgenos.
    if (Object.keys(changes).length > 0 || input.allergen_codes !== undefined) {
      await repos.dishes.update(businessId, dishId, changes, now);
    }
    if (input.allergen_codes !== undefined) {
      await repos.dishes.replaceAllergens(businessId, dishId, input.allergen_codes);
    }

    return loadDish(repos, businessId, dishId);
  });
}

/**
 * `PUT …/dishes/:dishId/image`: la clave debe estar en `dish-images/{businessId}/{dishId}/`
 * y existir (`invalid_path` si no). Borra la foto anterior tras confirmar.
 */
export async function setDishImage(
  ctx: AppContext,
  tenant: TenantContext,
  dishId: string,
  path: string | null,
): Promise<DishDto> {
  AuthorizationPolicy.assert(tenant.role, "menu:write");
  const { businessId } = tenant;
  const now = ctx.clock.now().toISOString();

  const exists = await ctx.uow.run((repos) => repos.dishes.findById(businessId, dishId));
  if (!exists) throw dishNotFound();
  if (path !== null && (!isDishImageKeyOf(path, businessId, dishId) || !(await ctx.files.exists(path)))) {
    throw new DomainError("invalid_path", "La ruta de la foto no es válida.");
  }

  const { dish, previous } = await ctx.uow.run(async (repos) => {
    const current = await repos.dishes.findById(businessId, dishId);
    if (!current) throw dishNotFound();
    if (current.imagePath === path) return { dish: toDishDto(current), previous: null };
    await repos.dishes.update(businessId, dishId, { imagePath: path }, now);
    return { dish: await loadDish(repos, businessId, dishId), previous: current.imagePath };
  });

  await deleteFilesQuietly(ctx, [previous]);
  return dish;
}

/** `DELETE …/dishes/:dishId`: borra el plato y, después, su foto. */
export async function deleteDish(ctx: AppContext, tenant: TenantContext, dishId: string): Promise<void> {
  AuthorizationPolicy.assert(tenant.role, "menu:write");
  const imagePath = await ctx.uow.run(async (repos) => {
    const dish = await repos.dishes.findById(tenant.businessId, dishId);
    if (!dish || !(await repos.dishes.delete(tenant.businessId, dishId))) throw dishNotFound();
    return dish.imagePath;
  });
  await deleteFilesQuietly(ctx, [imagePath]);
}

/** `PUT …/categories/:categoryId/dishes/order` (antiguo `reorder_dishes`): `position` = índice. */
export async function reorderDishes(
  ctx: AppContext,
  tenant: TenantContext,
  categoryId: string,
  ids: readonly string[],
): Promise<void> {
  AuthorizationPolicy.assert(tenant.role, "menu:write");
  const now = ctx.clock.now().toISOString();
  const { businessId } = tenant;
  await ctx.uow.run(async (repos) => {
    if (!(await repos.categories.findById(businessId, categoryId))) throw categoryNotFound();
    const current = await repos.dishes.listIdsInCategory(businessId, categoryId);
    if (!isSameIdSet(ids, current)) {
      throw new DomainError("invalid_ids", "La lista de platos no coincide con los de la categoría.");
    }
    await repos.dishes.setPositions(businessId, categoryId, ids, now);
  });
}
