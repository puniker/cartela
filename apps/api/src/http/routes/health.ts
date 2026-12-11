import { API_ROUTE_PATTERNS as routes } from "@cartela/shared";
import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";

import type { UseCases } from "../../application/use-cases";
import { SECURITY, TAGS } from "../openapi/document";
import { healthErrorSchema, healthOkSchema } from "../openapi/schemas";

/** `GET /health` (público): comprueba la BD. Lo usa el healthcheck de Docker. */
export function registerHealthRoutes(app: FastifyInstance, useCases: UseCases): void {
  app.withTypeProvider<ZodTypeProvider>().get(
    routes.health,
    {
      config: { rateLimit: false },
      logLevel: "warn",
      schema: {
        tags: [TAGS.system],
        summary: "Estado de la API",
        description: "Comprueba que la API responde y que la base de datos está accesible. Sin credenciales ni rate limit.",
        security: SECURITY.public,
        response: { 200: healthOkSchema, 503: healthErrorSchema },
      },
    },
    async (request, reply) => {
      try {
        await useCases.system.checkHealth();
        return { status: "ok" as const };
      } catch (error) {
        request.log.error({ err: error }, "Health check fallido");
        return reply.code(503).send({ status: "error" });
      }
    },
  );
}
