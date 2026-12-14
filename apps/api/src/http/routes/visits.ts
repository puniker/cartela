import {
  API_ROUTE_PATTERNS as routes,
  businessIdParamsSchema,
  publicMenuParamsSchema,
  recordMenuVisitSchema,
  visitStatsQuerySchema,
} from "@cartela/shared";
import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";

import type { UseCases } from "../../application/use-cases";
import { SECURITY, TAGS } from "../openapi/document";
import { INTERNAL_ERRORS, TENANT_ERRORS, errorResponses } from "../openapi/errors";
import { noContentSchema, visitStatsResponseSchema } from "../openapi/schemas";
import type { RateLimits } from "../plugins/security";
import { tenantOf } from "../request-context";

const tags = [TAGS.visits];

/** Visitas de la carta (specs/visitas/spec.md §6): registrar una apertura y leer las cifras del mes. */
export function registerVisitRoutes(app: FastifyInstance, useCases: UseCases, limits: RateLimits): void {
  const r = app.withTypeProvider<ZodTypeProvider>();

  r.post(
    routes.publicMenuVisits,
    {
      config: { rateLimit: limits.visit },
      schema: {
        tags,
        summary: "Registrar una apertura de la carta pública",
        description:
          "La llama el servidor de Next cuando el contador de la carta (`/c/{slug}/{lang}`) se monta en un navegador; sin sesión. El slug puede ser el actual o uno antiguo (cuenta para el local actual). `device_language` es `navigator.language`: se guarda su subetiqueta primaria (`en-GB` → `en`) y, si no es un idioma de 2–3 letras, como desconocido. La fecha, la hora y el día de la semana (Europe/Madrid) los pone la API con su reloj. No se guarda la IP ni el user agent: la IP del visitante (`X-Client-IP`) solo se usa en memoria para el límite propio de 30 peticiones por minuto.",
        security: SECURITY.internal,
        params: publicMenuParamsSchema,
        body: recordMenuVisitSchema,
        response: {
          ...errorResponses(INTERNAL_ERRORS, ["validation_failed", "not_found"]),
          204: noContentSchema.describe("Visita registrada."),
        },
      },
    },
    async (request, reply) => {
      await useCases.visits.recordMenuVisit(request.params.slug, request.body);
      return reply.code(204).send();
    },
  );

  r.get(
    routes.businessVisits,
    {
      preValidation: [app.authenticate],
      preHandler: [app.requireBusiness("visits:read")],
      schema: {
        tags,
        summary: "Visitas de la carta en un mes",
        description:
          "Dueño y personal (`visits:read`). `month` (`YYYY-MM`, desde `2000-01`) por defecto es el mes en curso en Europe/Madrid. Un mes que aún no ha empezado → `400 validation_failed` con `field_errors.month`; un mes anterior al alta del local responde con ceros. `first_visit_at` es la primera visita de toda la historia (`null`: nunca han abierto la carta).",
        security: SECURITY.session,
        params: businessIdParamsSchema,
        querystring: visitStatsQuerySchema,
        response: { ...errorResponses(TENANT_ERRORS, ["validation_failed"]), 200: visitStatsResponseSchema },
      },
    },
    async (request) => useCases.visits.getVisitStats(tenantOf(request), request.query),
  );
}
