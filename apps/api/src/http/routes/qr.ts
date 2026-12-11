import { API_ROUTE_PATTERNS as routes, businessIdParamsSchema, qrDesignSchema } from "@cartela/shared";
import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";

import type { UseCases } from "../../application/use-cases";
import { SECURITY, TAGS } from "../openapi/document";
import { TENANT_ERRORS, errorResponses } from "../openapi/errors";
import { qrDesignResponseSchema } from "../openapi/schemas";
import { tenantOf } from "../request-context";

const tags = [TAGS.qr];
const security = SECURITY.session;

export function registerQrRoutes(app: FastifyInstance, useCases: UseCases): void {
  const r = app.withTypeProvider<ZodTypeProvider>();
  const auth = [app.authenticate];

  r.get(
    routes.qrDesign,
    {
      preValidation: auth,
      preHandler: [app.requireBusiness("business:read")],
      schema: {
        tags,
        summary: "Diseño del QR del local",
        description:
          "Dueño y personal. Si el local nunca lo ha guardado devuelve el diseño por defecto con `updated_at: null`.",
        security,
        params: businessIdParamsSchema,
        response: { ...errorResponses(TENANT_ERRORS), 200: qrDesignResponseSchema },
      },
    },
    async (request) => useCases.qr.getQrDesign(tenantOf(request)),
  );

  r.put(
    routes.qrDesign,
    {
      preValidation: auth,
      preHandler: [app.requireBusiness("qr:write")],
      schema: {
        tags,
        summary: "Guardar el diseño del QR",
        description:
          "Dueño y personal. Sustituye el diseño completo (todas las claves, ninguna desconocida). Los colores se guardan en mayúsculas y el título recortado. Con un contraste entre módulos y fondo menor de 2:1 responde `qr_low_contrast` en `foreground`. Para restablecer, se envía el diseño por defecto.",
        security,
        params: businessIdParamsSchema,
        body: qrDesignSchema,
        response: {
          ...errorResponses(TENANT_ERRORS, [
            "not_owner",
            "validation_failed",
            "invalid_color",
            "invalid_qr_title",
            "invalid_qr_design",
            "qr_low_contrast",
          ]),
          200: qrDesignResponseSchema,
        },
      },
    },
    async (request) => useCases.qr.saveQrDesign(tenantOf(request), request.body),
  );
}
