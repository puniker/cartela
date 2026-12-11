import cors from "@fastify/cors";
import {
  ALLOWED_IMAGE_TYPES,
  API_ROUTE_PATTERNS as routes,
  MAX_IMAGE_BYTES,
  businessIdParamsSchema,
  uploadTicketParamsSchema,
  uploadTicketRequestSchema,
} from "@cartela/shared";
import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";

import type { UseCases } from "../../application/use-cases";
import { SECURITY, TAGS, documentRoute } from "../openapi/document";
import { TENANT_ERRORS, errorResponses } from "../openapi/errors";
import { uploadCompletedSchema, uploadTicketSchema } from "../openapi/schemas";
import type { RateLimits } from "../plugins/security";
import { tenantOf } from "../request-context";

const UPLOADS_PREFIX = "/v1/uploads";
/** Cuerpo máximo de una subida: el mayor de los perfiles; el del ticket se comprueba después. */
const MAX_UPLOAD_BODY = Math.max(...Object.values(MAX_IMAGE_BYTES));

const tags = [TAGS.uploads];

/** El cuerpo de la subida son los bytes en crudo: no hay esquema zod que lo describa. */
const uploadDoc = documentRoute({
  schema: {
    consumes: [...ALLOWED_IMAGE_TYPES],
    body: {
      type: "string",
      format: "binary",
      description: "Bytes de la imagen. `Content-Type` debe ser el del ticket y coincidir con el contenido real.",
    },
  },
});

function mediaType(header: string | undefined): string | null {
  const value = header?.split(";", 1)[0]?.trim().toLowerCase();
  return value ? value : null;
}

/** Ticket de subida (con sesión) y subida directa desde el navegador (con ticket). */
export async function registerUploadRoutes(
  app: FastifyInstance,
  useCases: UseCases,
  options: { corsOrigins: string[]; limits: RateLimits },
): Promise<void> {
  const r = app.withTypeProvider<ZodTypeProvider>();

  // Permiso por perfil en el caso de uso: logo → business:update; foto → menu:write.
  r.post(
    routes.uploads,
    {
      preValidation: [app.authenticate],
      preHandler: [app.requireBusiness("business:read")],
      schema: {
        tags,
        summary: "Pedir un ticket de subida",
        description:
          "Paso 1 de la subida de una imagen. `logo` solo el dueño; `dish_image` dueño y personal (con `dish_id` de un plato del local). Devuelve la `upload_url` (ticket de un solo uso que caduca en 10 minutos) y la `path` final, que se guarda después con `PUT …/logo` o `PUT …/dishes/{dishId}/image`.",
        security: SECURITY.session,
        params: businessIdParamsSchema,
        body: uploadTicketRequestSchema,
        response: {
          ...errorResponses(TENANT_ERRORS, [
            "not_owner",
            "validation_failed",
            "invalid_image_type",
            "image_too_large",
            "dish_not_found",
          ]),
          201: uploadTicketSchema,
        },
      },
    },
    async (request, reply) => reply.code(201).send(await useCases.uploads.requestUpload(tenantOf(request), request.body)),
  );

  // `PUT /v1/uploads/:ticket`: sin internal key; CORS SOLO aquí (contexto encapsulado con prefijo).
  await app.register(
    async (scope) => {
      await scope.register(cors, {
        origin: options.corsOrigins,
        methods: ["PUT"],
        allowedHeaders: ["Content-Type"],
        maxAge: 600,
      });

      // Bytes en crudo para cualquier tipo: el caso de uso exige el del ticket y su firma real.
      scope.removeAllContentTypeParsers();
      scope.addContentTypeParser("*", { parseAs: "buffer", bodyLimit: MAX_UPLOAD_BODY }, (_request, body, done) => {
        done(null, body);
      });

      scope.withTypeProvider<ZodTypeProvider>().put(
        routes.upload.slice(UPLOADS_PREFIX.length),
        {
          bodyLimit: MAX_UPLOAD_BODY,
          config: { rateLimit: options.limits.upload, swaggerTransform: uploadDoc },
          schema: {
            tags,
            summary: "Subir la imagen con el ticket",
            description:
              "Paso 2: el navegador envía los bytes directamente a la `upload_url`. Sin `X-Internal-Key` ni sesión: autoriza el ticket de la ruta (un solo uso). CORS solo para los orígenes de la web. Se comprueban el tipo declarado, la firma real del fichero y el tamaño máximo.",
            security: SECURITY.public,
            params: uploadTicketParamsSchema,
            response: {
              ...errorResponses(["rate_limited", "internal", "upload_invalid", "invalid_image_type", "image_too_large"]),
              201: uploadCompletedSchema,
            },
          },
        },
        async (request, reply) => {
          const result = await useCases.uploads.completeUpload({
            ticket: request.params.ticket,
            contentType: mediaType(request.headers["content-type"]),
            body: Buffer.isBuffer(request.body) ? request.body : Buffer.alloc(0),
          });
          return reply.code(201).send(result);
        },
      );
    },
    { prefix: UPLOADS_PREFIX },
  );
}
