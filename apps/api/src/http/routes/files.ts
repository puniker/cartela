import { ALLOWED_IMAGE_TYPES, API_ROUTE_PATTERNS as routes, imageContentTypeForKey } from "@cartela/shared";
import type { FastifyInstance } from "fastify";

import type { FileStorage } from "../../application/ports";
import { DomainError } from "../../domain/errors";
import { isPublicFileKey } from "../../domain/storage-keys";
import { SECURITY, TAGS, documentRoute } from "../openapi/document";
import { errorResponses } from "../openapi/errors";

/** Las claves son únicas por subida: el contenido de una URL nunca cambia. */
const FILE_CACHE_CONTROL = "public, max-age=31536000, immutable";

/** El comodín `*` de Fastify se documenta como el parámetro `{key}`. */
const fileDoc = documentRoute({
  url: "/files/{key}",
  schema: {
    params: {
      type: "object",
      required: ["key"],
      properties: {
        key: {
          type: "string",
          description: "Clave del fichero (puede contener `/`), p. ej. `logos/{businessId}/logo-….webp`.",
        },
      },
    },
  },
  response: {
    200: {
      description: "La imagen. `Cache-Control: public, max-age=31536000, immutable`.",
      content: Object.fromEntries(
        ALLOWED_IMAGE_TYPES.map((type) => [type, { schema: { type: "string", format: "binary" } }]),
      ),
    },
  },
});

/**
 * `GET /files/*` (público): solo claves bajo `logos/` y `dish-images/` con extensión de
 * imagen permitida, sin `..` ni rutas raras. Sin rate limit (lo usa el optimizador de imágenes).
 */
export function registerFileRoutes(app: FastifyInstance, files: FileStorage): void {
  app.get(
    routes.files,
    {
      config: { rateLimit: false, swaggerTransform: fileDoc },
      schema: {
        tags: [TAGS.files],
        summary: "Descargar una imagen",
        description:
          "Logos (`logos/…`) y fotos de platos (`dish-images/…`) en PNG, JPEG o WebP. Público, sin rate limit y con caché inmutable (cada subida tiene una clave nueva).",
        security: SECURITY.public,
        response: errorResponses(["not_found", "internal"]),
      },
    },
    async (request, reply) => {
      const key = (request.params as { "*"?: string })["*"] ?? "";
      const contentType = imageContentTypeForKey(key);
      if (!contentType || !isPublicFileKey(key)) throw new DomainError("not_found", "Fichero no encontrado.");

      const file = await files.read(key);
      if (!file) throw new DomainError("not_found", "Fichero no encontrado.");

      return reply
        .header("content-type", contentType)
        .header("content-length", file.size)
        .header("cache-control", FILE_CACHE_CONTROL)
        .header("x-content-type-options", "nosniff")
        .send(file.stream);
    },
  );
}
