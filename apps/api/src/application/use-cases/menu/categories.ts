import type {
  BusinessMenuResponse,
  Category as CategoryDto,
  CreatedResponse,
  createCategoryRequestSchema,
  updateCategoryRequestSchema,
} from "@cartela/shared";
import type { z } from "zod";

import { AuthorizationPolicy } from "../../../domain/authorization";
import { DomainError } from "../../../domain/errors";
import { isSameIdSet, nextPosition, type CategoryChanges } from "../../../domain/menu";
import { assertCategoryTranslations } from "../../../domain/translations";
import type { AppContext, TenantContext } from "../../context";
import { toCategoryDto, toDishDto } from "../../mappers";
import { deleteFilesQuietly } from "../../services/files";

function categoryNotFound(): DomainError {
  return new DomainError("category_not_found", "La categoría no existe.");
}

/** `GET /v1/businesses/:businessId/menu`: categorías y platos ordenados por `position, created_at, id`. */
export async function getBusinessMenu(ctx: AppContext, tenant: TenantContext): Promise<BusinessMenuResponse> {
  AuthorizationPolicy.assert(tenant.role, "menu:read");
  return ctx.uow.run(async (repos) => {
    const categories = await repos.categories.list(tenant.businessId);
    const dishes = await repos.dishes.list(tenant.businessId);
    return { categories: categories.map(toCategoryDto), dishes: dishes.map(toDishDto) };
  });
}

/** `POST …/categories`: al final (última posición + 1). */
export async function createCategory(
  ctx: AppContext,
  tenant: TenantContext,
  input: z.output<typeof createCategoryRequestSchema>,
): Promise<CreatedResponse> {
  AuthorizationPolicy.assert(tenant.role, "menu:write");
  const translations = assertCategoryTranslations(input.translations);
  const now = ctx.clock.now().toISOString();

  return ctx.uow.run(async (repos) => {
    const id = ctx.ids.uuid();
    await repos.categories.insert(tenant.businessId, {
      id,
      businessId: tenant.businessId,
      position: nextPosition(await repos.categories.maxPosition(tenant.businessId)),
      isVisible: input.is_visible ?? true,
      translations,
      createdAt: now,
      updatedAt: now,
    });
    return { id };
  });
}

/** `PATCH …/categories/:categoryId`. */
export async function updateCategory(
  ctx: AppContext,
  tenant: TenantContext,
  categoryId: string,
  input: z.output<typeof updateCategoryRequestSchema>,
): Promise<CategoryDto> {
  AuthorizationPolicy.assert(tenant.role, "menu:write");
  const changes: CategoryChanges = {};
  if (input.translations !== undefined) changes.translations = assertCategoryTranslations(input.translations);
  if (input.is_visible !== undefined) changes.isVisible = input.is_visible;
  const now = ctx.clock.now().toISOString();

  return ctx.uow.run(async (repos) => {
    const category =
      Object.keys(changes).length === 0
        ? await repos.categories.findById(tenant.businessId, categoryId)
        : await repos.categories.update(tenant.businessId, categoryId, changes, now);
    if (!category) throw categoryNotFound();
    return toCategoryDto(category);
  });
}

/** `DELETE …/categories/:categoryId`: borra sus platos en cascada y, después, sus fotos. */
export async function deleteCategory(ctx: AppContext, tenant: TenantContext, categoryId: string): Promise<void> {
  AuthorizationPolicy.assert(tenant.role, "menu:write");
  const imagePaths = await ctx.uow.run(async (repos) => {
    const paths = await repos.dishes.listImagePaths(tenant.businessId, categoryId);
    if (!(await repos.categories.delete(tenant.businessId, categoryId))) throw categoryNotFound();
    return paths;
  });
  await deleteFilesQuietly(ctx, imagePaths);
}

/** `PUT …/categories/order` (antiguo `reorder_categories`): `position` = índice. */
export async function reorderCategories(ctx: AppContext, tenant: TenantContext, ids: readonly string[]): Promise<void> {
  AuthorizationPolicy.assert(tenant.role, "menu:write");
  const now = ctx.clock.now().toISOString();
  await ctx.uow.run(async (repos) => {
    const current = await repos.categories.listIds(tenant.businessId);
    if (!isSameIdSet(ids, current)) {
      throw new DomainError("invalid_ids", "La lista de categorías no coincide con las del local.");
    }
    await repos.categories.setPositions(tenant.businessId, ids, now);
  });
}
