import {
  API_ROUTE_PATTERNS as routes,
  businessIdParamsSchema,
  createBusinessRequestSchema,
  setBusinessLogoRequestSchema,
  setDailyResetRequestSchema,
  slugAvailabilityQuerySchema,
  updateBusinessRequestSchema,
} from "@cartela/shared";
import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";

import type { UseCases } from "../../application/use-cases";
import { SECURITY, TAGS } from "../openapi/document";
import { SESSION_ERRORS, TENANT_ERRORS, errorResponses } from "../openapi/errors";
import { businessSummarySchema, slugAvailabilitySchema, updateBusinessSchema } from "../openapi/schemas";
import { authOf, tenantOf } from "../request-context";

const tags = [TAGS.businesses];
const security = SECURITY.session;

export function registerBusinessRoutes(app: FastifyInstance, useCases: UseCases): void {
  const r = app.withTypeProvider<ZodTypeProvider>();
  const auth = [app.authenticate];

  r.get(
    routes.slugAvailability,
    {
      preValidation: auth,
      schema: {
        tags,
        summary: "Comprobar si un slug está libre",
        description:
          "Normaliza el slug y devuelve si se puede usar y, si no, el motivo (nunca es un error). Con `business_id` (de un local del usuario) su slug actual y sus slugs antiguos cuentan como libres.",
        security,
        querystring: slugAvailabilityQuerySchema,
        response: { ...errorResponses(SESSION_ERRORS, ["validation_failed"]), 200: slugAvailabilitySchema },
      },
    },
    async (request) =>
      useCases.businesses.checkSlugAvailability(authOf(request).userId, {
        slug: request.query.slug,
        businessId: request.query.business_id ?? null,
      }),
  );

  r.post(
    routes.businesses,
    {
      preValidation: auth,
      schema: {
        tags,
        summary: "Dar de alta un local",
        description:
          "El usuario queda como dueño. Plan `free`, plantilla `mantel` (`DEFAULT_TEMPLATE_ID`), idiomas `es` y `en` y sin reinicio diario de agotados.",
        security,
        body: createBusinessRequestSchema,
        response: {
          ...errorResponses(SESSION_ERRORS, [
            "validation_failed",
            "invalid_name",
            "invalid_location",
            "slug_invalid",
            "slug_reserved",
            "slug_taken",
          ]),
          201: businessSummarySchema,
        },
      },
    },
    async (request, reply) => {
      const business = await useCases.businesses.createBusiness(authOf(request).userId, request.body);
      return reply.code(201).send(business);
    },
  );

  r.get(
    routes.business,
    {
      preValidation: auth,
      preHandler: [app.requireBusiness("business:read")],
      schema: {
        tags,
        summary: "Datos del local",
        description: "Dueño y personal.",
        security,
        params: businessIdParamsSchema,
        response: { ...errorResponses(TENANT_ERRORS), 200: businessSummarySchema },
      },
    },
    async (request) => useCases.businesses.getBusiness(tenantOf(request)),
  );

  r.patch(
    routes.business,
    {
      preValidation: auth,
      preHandler: [app.requireBusiness("business:update")],
      schema: {
        tags,
        summary: "Cambiar los datos del local",
        description:
          "Solo el dueño. Solo cambian las claves presentes. Al cambiar el slug, el anterior queda como redirección (los QR impresos siguen funcionando). `daily_reset_enabled` no se cambia aquí (`PUT …/daily-reset`). Las plantillas premium exigen el plan Pro y `default_language` debe estar entre `enabled_languages` (siempre con `es`). `accent_color`, `background_color` y `font_family` a `null` vuelven a «automático».",
        security,
        params: businessIdParamsSchema,
        body: updateBusinessRequestSchema,
        response: {
          ...errorResponses(TENANT_ERRORS, [
            "not_owner",
            "validation_failed",
            "invalid_name",
            "invalid_location",
            "slug_invalid",
            "slug_reserved",
            "slug_taken",
            "template_not_found",
            "premium_template",
            "invalid_color",
            "invalid_font",
            "invalid_languages",
          ]),
          200: updateBusinessSchema,
        },
      },
    },
    async (request) => useCases.businesses.updateBusiness(tenantOf(request), request.body),
  );

  r.put(
    routes.businessDailyReset,
    {
      preValidation: auth,
      preHandler: [app.requireBusiness("menu:write")],
      schema: {
        tags,
        summary: "Activar o desactivar el reinicio diario de agotados",
        description:
          "Dueño y personal (es disponibilidad de la carta: permiso `menu:write`). Con `daily_reset_enabled: true`, cada día a partir de las 06:00 (Europe/Madrid) los platos agotados antes de esa hora vuelven a estar disponibles. Al activarlo, el primer reinicio es el de la próxima mañana. Idempotente.",
        security,
        params: businessIdParamsSchema,
        body: setDailyResetRequestSchema,
        response: { ...errorResponses(TENANT_ERRORS, ["validation_failed"]), 200: businessSummarySchema },
      },
    },
    async (request) =>
      useCases.availability.setDailyReset(tenantOf(request), request.body.daily_reset_enabled),
  );

  r.put(
    routes.businessLogo,
    {
      preValidation: auth,
      preHandler: [app.requireBusiness("business:update")],
      schema: {
        tags,
        summary: "Poner o quitar el logo",
        description:
          "Solo el dueño. `path` es la clave devuelta por la subida (`logos/{businessId}/…`, ya subida) o `null` para quitarlo. El fichero anterior se borra.",
        security,
        params: businessIdParamsSchema,
        body: setBusinessLogoRequestSchema,
        response: {
          ...errorResponses(TENANT_ERRORS, ["not_owner", "validation_failed", "invalid_path"]),
          200: businessSummarySchema,
        },
      },
    },
    async (request) => useCases.businesses.setBusinessLogo(tenantOf(request), request.body.path),
  );
}
