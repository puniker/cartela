import multipart from "@fastify/multipart";
import {
  API_ROUTE_PATTERNS as routes,
  IMPORT_MAX_IMAGES,
  IMPORT_MAX_IMAGE_BYTES,
  businessIdParamsSchema,
  importRequestSchema,
} from "@cartela/shared";
import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";

import { DomainError } from "../../domain/errors";
import type { UseCases } from "../../application/use-cases";
import { SECURITY, TAGS, documentRoute } from "../openapi/document";
import { TENANT_ERRORS, errorResponses } from "../openapi/errors";
import { importProposalResponseSchema, importResultResponseSchema } from "../openapi/schemas";
import type { RateLimits } from "../plugins/security";
import { tenantOf } from "../request-context";

const tags = [TAGS.menu];
const security = SECURITY.session;

/** Cuerpo `multipart/form-data` de la propuesta: no hay esquema zod que lo describa. */
const proposalDoc = documentRoute({
  schema: {
    consumes: ["multipart/form-data"],
    body: {
      type: "object",
      required: ["images"],
      properties: {
        images: {
          type: "array",
          minItems: 1,
          maxItems: IMPORT_MAX_IMAGES,
          items: { type: "string", format: "binary" },
          description: `De 1 a ${IMPORT_MAX_IMAGES} fotos (PNG, JPEG o WebP; ${IMPORT_MAX_IMAGE_BYTES / (1024 * 1024)} MB cada una). Un campo \`images\` por foto.`,
        },
      },
    },
  },
});

/**
 * Importar la carta desde fotos (permiso `menu:import`: solo admin). La propuesta no escribe
 * nada; la importación SUSTITUYE toda la carta del negocio.
 */
export async function registerMenuImportRoutes(
  app: FastifyInstance,
  useCases: UseCases,
  limits: RateLimits,
): Promise<void> {
  // Contexto encapsulado: el parser multipart solo existe para la propuesta.
  await app.register(async (scope) => {
    await scope.register(multipart, {
      limits: { fileSize: IMPORT_MAX_IMAGE_BYTES, files: IMPORT_MAX_IMAGES + 1, fields: 10, parts: 30 },
    });

    scope.withTypeProvider<ZodTypeProvider>().post(
      routes.menuImportProposal,
      {
        preValidation: [app.authenticate],
        preHandler: [app.requireBusiness("menu:import")],
        config: { rateLimit: limits.importProposal, swaggerTransform: proposalDoc },
        schema: {
          tags,
          summary: "Proponer la carta a partir de fotos (IA)",
          description:
            "Solo lectura: no guarda ni borra nada. Las fotos se reducen en el navegador, se envían a un servicio de IA y no se guardan. Devuelve idioma, categorías y platos normalizados (nombres ≤150, descripciones ≤1000, alérgenos solo del catálogo, máx. 40 categorías y 400 platos con `truncated`). El proveedor de IA tiene un tiempo máximo de 60 s.",
          security,
          params: businessIdParamsSchema,
          response: {
            ...errorResponses(TENANT_ERRORS, [
              "not_owner",
              "validation_failed",
              "import_too_many_images",
              "invalid_image_type",
              "image_too_large",
              "import_nothing_found",
              "ai_unavailable",
            ]),
            200: importProposalResponseSchema,
          },
        },
      },
      async (request) => {
        const files: Buffer[] = [];
        for await (const part of request.parts()) {
          if (part.type !== "file") continue;
          if (part.fieldname !== "images") {
            part.file.resume();
            continue;
          }
          files.push(await part.toBuffer());
          if (files.length > IMPORT_MAX_IMAGES) {
            throw new DomainError("import_too_many_images", `Máximo ${IMPORT_MAX_IMAGES} fotos.`);
          }
        }
        return useCases.menu.proposeMenuImport(tenantOf(request), files);
      },
    );
  });

  app.withTypeProvider<ZodTypeProvider>().post(
    routes.menuImport,
    {
      preValidation: [app.authenticate],
      preHandler: [app.requireBusiness("menu:import")],
      schema: {
        tags,
        summary: "Importar la carta (sustituye toda la carta)",
        description:
          "Sustituye toda la carta del negocio: en una sola transacción borra todas sus categorías y platos (con sus alérgenos) y crea los recibidos, visibles y disponibles, sin fusionar con lo existente. Exige `confirm_replace: true`. Si `language` no es `es`, el texto se guarda en ese idioma y también en `es` como base provisional, y el idioma se activa si no lo estaba. Las fotos de los platos borrados se eliminan después de confirmar. Máx. 40 categorías y 400 platos. El borrado es irreversible.",
        security,
        params: businessIdParamsSchema,
        body: importRequestSchema,
        response: {
          ...errorResponses(TENANT_ERRORS, ["not_owner", "validation_failed", "invalid_allergen", "import_too_large"]),
          201: importResultResponseSchema,
        },
      },
    },
    async (request, reply) => reply.code(201).send(await useCases.menu.importMenu(tenantOf(request), request.body)),
  );
}
