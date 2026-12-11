import { isApiErrorBody, type ErrorCode, type FieldErrors } from "@cartela/shared/errors";

/**
 * Error de una llamada a la API. Módulo puro (sin `server-only`): lo usan el cliente de
 * servidor (`apiFetch`) y la subida de imágenes desde el navegador.
 *
 * `code`:
 * - un `ErrorCode` del contrato si la API respondió con `{ error: { code, … } }`;
 * - `network_error`: no hubo respuesta (sin conexión, DNS, timeout);
 * - `not_configured`: faltan `API_URL`/`API_INTERNAL_SECRET`;
 * - `unexpected_response`: respuesta sin el formato de error del contrato.
 */
export type ApiErrorCode = ErrorCode | "network_error" | "not_configured" | "unexpected_response";

export class ApiError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode;
  readonly fieldErrors: FieldErrors;

  constructor(status: number, code: ApiErrorCode, fieldErrors: FieldErrors = {}, message?: string) {
    super(message ?? `API ${status} ${code}`);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

export function isApiError(value: unknown): value is ApiError {
  return value instanceof ApiError;
}

/** Construye el `ApiError` de una respuesta no satisfactoria a partir de su cuerpo (ya parseado o `null`). */
export function apiErrorFromBody(status: number, body: unknown): ApiError {
  if (isApiErrorBody(body)) {
    return new ApiError(status, body.error.code, body.error.field_errors ?? {}, body.error.message);
  }
  // Sin cuerpo de error del contrato: un 401 sigue significando "sin sesión".
  if (status === 401) return new ApiError(status, "not_authenticated");
  return new ApiError(status, "unexpected_response");
}

/** Lee el cuerpo JSON de una respuesta sin lanzar (`null` si no es JSON). */
export async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}
