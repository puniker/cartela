import { ERROR_HTTP_STATUS, type ErrorCode, type FieldErrors } from "@cartela/shared";

/**
 * Error de negocio con un código estable del contrato (`ErrorCode`). El error handler
 * HTTP lo convierte en `{ error: { code, message, field_errors? } }` con el estado de
 * `ERROR_HTTP_STATUS`. `message` es solo para logs: la web traduce por `code`.
 */
export class DomainError extends Error {
  readonly code: ErrorCode;
  readonly fieldErrors: FieldErrors | undefined;

  constructor(code: ErrorCode, message?: string, options?: { fieldErrors?: FieldErrors; cause?: unknown }) {
    super(message ?? code, options?.cause === undefined ? undefined : { cause: options.cause });
    this.name = "DomainError";
    this.code = code;
    this.fieldErrors = options?.fieldErrors;
  }

  get status(): number {
    return ERROR_HTTP_STATUS[this.code];
  }
}

export function isDomainError(error: unknown): error is DomainError {
  return error instanceof DomainError;
}
