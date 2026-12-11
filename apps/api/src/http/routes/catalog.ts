import { API_ROUTE_PATTERNS as routes } from "@cartela/shared";
import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";

import type { UseCases } from "../../application/use-cases";
import { SECURITY, TAGS } from "../openapi/document";
import { INTERNAL_ERRORS, errorResponses } from "../openapi/errors";
import { allergensSchema, templatesSchema } from "../openapi/schemas";

/** Catálogos fijos: cacheables (Next los guarda con `'use cache'`). */
const CATALOG_CACHE_CONTROL = "public, max-age=300";

export function registerCatalogRoutes(app: FastifyInstance, useCases: UseCases): void {
  const r = app.withTypeProvider<ZodTypeProvider>();

  r.get(
    routes.catalogTemplates,
    {
      schema: {
        tags: [TAGS.catalog],
        summary: "Plantillas de la carta",
        description: "Las plantillas disponibles; las `is_premium` solo con el plan Pro. Cacheable 5 minutos.",
        security: SECURITY.internal,
        response: { ...errorResponses(INTERNAL_ERRORS), 200: templatesSchema },
      },
    },
    async (_request, reply) => {
      reply.header("cache-control", CATALOG_CACHE_CONTROL);
      return useCases.catalog.listTemplates();
    },
  );

  r.get(
    routes.catalogAllergens,
    {
      schema: {
        tags: [TAGS.catalog],
        summary: "Alérgenos",
        description: "Los 14 alérgenos de la UE con su icono y su nombre en los 8 idiomas. Fijos: no se editan ni se traducen. Cacheable 5 minutos.",
        security: SECURITY.internal,
        response: { ...errorResponses(INTERNAL_ERRORS), 200: allergensSchema },
      },
    },
    async (_request, reply) => {
      reply.header("cache-control", CATALOG_CACHE_CONTROL);
      return useCases.catalog.listAllergens();
    },
  );
}
