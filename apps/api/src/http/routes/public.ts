import { API_ROUTE_PATTERNS as routes, publicMenuParamsSchema } from "@cartela/shared";
import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";

import type { UseCases } from "../../application/use-cases";
import { SECURITY, TAGS } from "../openapi/document";
import { INTERNAL_ERRORS, errorResponses } from "../openapi/errors";
import { publicMenuSchema } from "../openapi/schemas";

/** Carta pública (sin sesión, con internal key): siempre 200 con `status` ok/unpublished/redirect/not_found. */
export function registerPublicRoutes(app: FastifyInstance, useCases: UseCases): void {
  app.withTypeProvider<ZodTypeProvider>().get(
    routes.publicMenu,
    {
      schema: {
        tags: [TAGS.publicMenu],
        summary: "Carta pública de un local",
        description:
          "La que ve el cliente al escanear el QR. Responde siempre 200 y el resultado va en `status`: `ok` (incluye los platos agotados con `is_available: false`), `unpublished` (el local existe pero ha ocultado la carta: solo nombre, logo, color principal e idioma por defecto), `redirect` (slug antiguo de un local publicado: la web redirige con 308) o `not_found` (no existe). Solo publica los idiomas activos del local. Next la cachea con `cacheTag`.",
        security: SECURITY.internal,
        params: publicMenuParamsSchema,
        response: { ...errorResponses(INTERNAL_ERRORS, ["validation_failed"]), 200: publicMenuSchema },
      },
    },
    async (request) => useCases.publicMenu.getPublicMenu(request.params.slug),
  );
}
