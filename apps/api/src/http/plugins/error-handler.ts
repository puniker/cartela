import { API_ROUTE_PATTERNS, ERROR_HTTP_STATUS, issuesToApiError, type ApiErrorBody, type ErrorCode } from "@cartela/shared";
import type { FastifyError, FastifyRequest } from "fastify";
import fp from "fastify-plugin";
import { hasZodFastifySchemaValidationErrors } from "fastify-type-provider-zod";

import { isDomainError } from "../../domain/errors";

type ErrorResponse = { status: number; body: ApiErrorBody };

function body(code: ErrorCode, message: string, fieldErrors?: ApiErrorBody["error"]["field_errors"]): ApiErrorBody {
  return { error: fieldErrors ? { code, message, field_errors: fieldErrors } : { code, message } };
}

function respond(code: ErrorCode, message: string, fieldErrors?: ApiErrorBody["error"]["field_errors"]): ErrorResponse {
  return { status: ERROR_HTTP_STATUS[code], body: body(code, message, fieldErrors) };
}

function isUploadRoute(request: FastifyRequest): boolean {
  return request.routeOptions.url === API_ROUTE_PATTERNS.upload;
}

/**
 * Traduce cualquier error al cuerpo del contrato (`{ error: { code, message, field_errors? } }`):
 * - `DomainError` → su código y el estado de `ERROR_HTTP_STATUS`;
 * - validación zod → `issuesToApiError` (código del primer issue o `validation_failed`);
 * - errores de Fastify (cuerpo demasiado grande, tipo no admitido, JSON roto) → códigos del contrato;
 * - cualquier otro → `500 internal` sin detalles.
 */
export function toErrorResponse(error: unknown, request: FastifyRequest): ErrorResponse {
  if (isDomainError(error)) return respond(error.code, error.message, error.fieldErrors);

  if (hasZodFastifySchemaValidationErrors(error)) {
    const issues = error.validation.map((issue) => ({
      path: issue.instancePath.split("/").filter(Boolean),
      message: issue.message ?? "",
    }));
    const { code, field_errors } = issuesToApiError(issues);
    return respond(code, "Los datos enviados no son válidos.", field_errors);
  }

  const fastifyError = error as Partial<FastifyError>;
  switch (fastifyError.code) {
    case "FST_ERR_CTP_BODY_TOO_LARGE":
      return isUploadRoute(request)
        ? respond("image_too_large", "El fichero supera el tamaño máximo.")
        : respond("validation_failed", "El cuerpo de la petición es demasiado grande.");
    case "FST_REQ_FILE_TOO_LARGE":
      return respond("image_too_large", "Una foto supera el tamaño máximo.");
    case "FST_FILES_LIMIT":
      return respond("import_too_many_images", "Demasiadas fotos.");
    case "FST_ERR_CTP_INVALID_MEDIA_TYPE":
      return isUploadRoute(request)
        ? respond("invalid_image_type", "Tipo de fichero no admitido.")
        : respond("validation_failed", "Tipo de contenido no admitido.");
  }

  const status = fastifyError.statusCode;
  if (status === 429) return respond("rate_limited", "Demasiadas peticiones. Inténtalo más tarde.");
  if (typeof status === "number" && status >= 400 && status < 500) {
    return respond("validation_failed", "La petición no es válida.");
  }

  return respond("internal", "Error interno.");
}

export const errorHandlerPlugin = fp(
  async (app) => {
    app.setErrorHandler((error, request, reply) => {
      const { status, body: payload } = toErrorResponse(error, request);
      if (status >= 500) request.log.error({ err: error }, "Error no controlado");
      return reply.status(status).send(payload);
    });

    app.setNotFoundHandler((_request, reply) => {
      const { status, body: payload } = respond("not_found", "Ruta no encontrada.");
      return reply.status(status).send(payload);
    });
  },
  { name: "error-handler" },
);
