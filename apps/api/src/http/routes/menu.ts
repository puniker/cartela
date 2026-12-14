import {
  API_ROUTE_PATTERNS as routes,
  businessIdParamsSchema,
  categoryParamsSchema,
  createCategoryRequestSchema,
  createDishRequestSchema,
  dishParamsSchema,
  reorderCategoriesRequestSchema,
  reorderDishesRequestSchema,
  setDishImageRequestSchema,
  updateCategoryRequestSchema,
  updateDishRequestSchema,
} from "@cartela/shared";
import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";

import type { UseCases } from "../../application/use-cases";
import { SECURITY, TAGS } from "../openapi/document";
import { TENANT_ERRORS, errorResponses } from "../openapi/errors";
import { businessMenuSchema, categorySchema, createdSchema, dishSchema, noContentSchema } from "../openapi/schemas";
import { tenantOf } from "../request-context";

const tags = [TAGS.menu];
const security = SECURITY.session;

/** Códigos del cuerpo de un plato (alta y edición). */
const DISH_BODY_ERRORS = [
  "validation_failed",
  "category_not_found",
  "translations_invalid",
  "invalid_price",
  "invalid_allergen",
] as const;

/** Carta del panel (permisos `menu:read` / `menu:write`: dueño y personal). */
export function registerMenuRoutes(app: FastifyInstance, useCases: UseCases): void {
  const r = app.withTypeProvider<ZodTypeProvider>();
  const read = { preValidation: [app.authenticate], preHandler: [app.requireBusiness("menu:read")] };
  const write = { preValidation: [app.authenticate], preHandler: [app.requireBusiness("menu:write")] };

  r.get(
    routes.businessMenu,
    {
      ...read,
      schema: {
        tags,
        summary: "Carta completa del local",
        description: "Todas las categorías y platos (también los ocultos y no disponibles), por `position`.",
        security,
        params: businessIdParamsSchema,
        response: { ...errorResponses(TENANT_ERRORS), 200: businessMenuSchema },
      },
    },
    async (request) => useCases.menu.getBusinessMenu(tenantOf(request)),
  );

  // Categorías
  r.post(
    routes.categories,
    {
      ...write,
      schema: {
        tags,
        summary: "Crear una categoría",
        description: "Se añade al final.",
        security,
        params: businessIdParamsSchema,
        body: createCategoryRequestSchema,
        response: {
          ...errorResponses(TENANT_ERRORS, ["validation_failed", "translations_invalid"]),
          201: createdSchema,
        },
      },
    },
    async (request, reply) => reply.code(201).send(await useCases.menu.createCategory(tenantOf(request), request.body)),
  );

  r.put(
    routes.categoriesOrder,
    {
      ...write,
      schema: {
        tags,
        summary: "Reordenar las categorías",
        description: "`ids` debe ser exactamente el conjunto de categorías actual, en el orden nuevo.",
        security,
        params: businessIdParamsSchema,
        body: reorderCategoriesRequestSchema,
        response: { ...errorResponses(TENANT_ERRORS, ["validation_failed", "invalid_ids"]), 204: noContentSchema },
      },
    },
    async (request, reply) => {
      await useCases.menu.reorderCategories(tenantOf(request), request.body.ids);
      return reply.code(204).send();
    },
  );

  r.patch(
    routes.category,
    {
      ...write,
      schema: {
        tags,
        summary: "Cambiar una categoría",
        description: "Traducciones y visibilidad; solo cambian las claves presentes.",
        security,
        params: categoryParamsSchema,
        body: updateCategoryRequestSchema,
        response: {
          ...errorResponses(TENANT_ERRORS, ["validation_failed", "category_not_found", "translations_invalid"]),
          200: categorySchema,
        },
      },
    },
    async (request) => useCases.menu.updateCategory(tenantOf(request), request.params.categoryId, request.body),
  );

  r.delete(
    routes.category,
    {
      ...write,
      schema: {
        tags,
        summary: "Borrar una categoría",
        description: "Borra también sus platos y sus fotos.",
        security,
        params: categoryParamsSchema,
        response: { ...errorResponses(TENANT_ERRORS, ["category_not_found"]), 204: noContentSchema },
      },
    },
    async (request, reply) => {
      await useCases.menu.deleteCategory(tenantOf(request), request.params.categoryId);
      return reply.code(204).send();
    },
  );

  r.put(
    routes.categoryDishesOrder,
    {
      ...write,
      schema: {
        tags,
        summary: "Reordenar los platos de una categoría",
        description: "`ids` debe ser exactamente el conjunto de platos actual de la categoría, en el orden nuevo.",
        security,
        params: categoryParamsSchema,
        body: reorderDishesRequestSchema,
        response: {
          ...errorResponses(TENANT_ERRORS, ["validation_failed", "category_not_found", "invalid_ids"]),
          204: noContentSchema,
        },
      },
    },
    async (request, reply) => {
      await useCases.menu.reorderDishes(tenantOf(request), request.params.categoryId, request.body.ids);
      return reply.code(204).send();
    },
  );

  // Platos
  r.get(
    routes.dish,
    {
      ...read,
      schema: {
        tags,
        summary: "Un plato",
        description: "Datos completos de un plato (con sus traducciones y alérgenos).",
        security,
        params: dishParamsSchema,
        response: { ...errorResponses(TENANT_ERRORS, ["dish_not_found"]), 200: dishSchema },
      },
    },
    async (request) => useCases.menu.getDish(tenantOf(request), request.params.dishId),
  );

  r.post(
    routes.dishes,
    {
      ...write,
      schema: {
        tags,
        summary: "Crear un plato",
        description:
          "Se añade al final de su categoría. `price` en euros con 2 decimales como máximo (`null` = según mercado); `allergen_codes` de los 14 de la UE. Con `is_available: false` nace agotado (`sold_out_at` = ahora).",
        security,
        params: businessIdParamsSchema,
        body: createDishRequestSchema,
        response: { ...errorResponses(TENANT_ERRORS, DISH_BODY_ERRORS), 201: createdSchema },
      },
    },
    async (request, reply) => reply.code(201).send(await useCases.menu.createDish(tenantOf(request), request.body)),
  );

  r.patch(
    routes.dish,
    {
      ...write,
      schema: {
        tags,
        summary: "Cambiar un plato",
        description:
          "Solo cambian las claves presentes. Si cambia de categoría, va al final de la nueva. Al pasar `is_available` a `false` se fija `sold_out_at` (hora actual) y al volver a `true` se quita.",
        security,
        params: dishParamsSchema,
        body: updateDishRequestSchema,
        response: { ...errorResponses(TENANT_ERRORS, DISH_BODY_ERRORS, ["dish_not_found"]), 200: dishSchema },
      },
    },
    async (request) => useCases.menu.updateDish(tenantOf(request), request.params.dishId, request.body),
  );

  r.post(
    routes.dishDuplicate,
    {
      ...write,
      schema: {
        tags,
        summary: "Duplicar un plato",
        description:
          "Crea una copia justo debajo del original (los siguientes de la categoría bajan un puesto) con las mismas traducciones (« (copia)» al final del nombre en castellano, recortado a 150 caracteres), precio, alérgenos, disponibilidad (y `sold_out_at`) y categoría. Si tiene foto, se copia el fichero a la carpeta del plato nuevo (`dish-images/{businessId}/{nuevoId}/…`). Devuelve el plato nuevo.",
        security,
        params: dishParamsSchema,
        response: { ...errorResponses(TENANT_ERRORS, ["dish_not_found"]), 201: dishSchema },
      },
    },
    async (request, reply) =>
      reply.code(201).send(await useCases.menu.duplicateDish(tenantOf(request), request.params.dishId)),
  );

  r.put(
    routes.dishImage,
    {
      ...write,
      schema: {
        tags,
        summary: "Poner o quitar la foto de un plato",
        description:
          "`path` es la clave devuelta por la subida (`dish-images/{businessId}/{dishId}/…`, ya subida) o `null` para quitarla. La foto anterior se borra.",
        security,
        params: dishParamsSchema,
        body: setDishImageRequestSchema,
        response: {
          ...errorResponses(TENANT_ERRORS, ["validation_failed", "dish_not_found", "invalid_path"]),
          200: dishSchema,
        },
      },
    },
    async (request) => useCases.menu.setDishImage(tenantOf(request), request.params.dishId, request.body.path),
  );

  r.delete(
    routes.dish,
    {
      ...write,
      schema: {
        tags,
        summary: "Borrar un plato",
        description: "Borra también su foto.",
        security,
        params: dishParamsSchema,
        response: { ...errorResponses(TENANT_ERRORS, ["dish_not_found"]), 204: noContentSchema },
      },
    },
    async (request, reply) => {
      await useCases.menu.deleteDish(tenantOf(request), request.params.dishId);
      return reply.code(204).send();
    },
  );
}
