/**
 * Códigos de error estables del contrato HTTP (plan §6.3). La API los emite en
 * `{ error: { code, message, field_errors? } }` y la web los traduce SIEMPRE por `code`
 * (el `message` es solo para logs).
 *
 * Los de invitaciones (`already_member`, `invitation_*`, `email_mismatch`) quedan
 * reservados para cuando vuelva la gestión de equipo: no se emiten ahora.
 * `email_not_confirmed` también está reservado: la verificación del email es opcional
 * (plan, Anexo C) y la API ya no lo emite.
 */
export const ERROR_CODES = [
  "not_authenticated",
  "not_owner",
  "not_member",
  "invalid_name",
  "invalid_location",
  "invalid_email",
  "email_exists",
  "account_exists_unverified",
  "slug_taken",
  "slug_invalid",
  "slug_reserved",
  "premium_template",
  "template_not_found",
  "invalid_languages",
  "invalid_color",
  "invalid_font",
  "invalid_price",
  "translations_invalid",
  "invalid_ids",
  "category_not_found",
  "dish_not_found",
  "invalid_allergen",
  "invalid_qr_design",
  "invalid_qr_title",
  "qr_low_contrast",
  "invalid_path",
  "invalid_image_type",
  "image_too_large",
  "upload_invalid",
  "invalid_credentials",
  "email_not_confirmed",
  "weak_password",
  "token_invalid",
  "oauth_unavailable",
  "oauth_failed",
  "rate_limited",
  "validation_failed",
  "ai_unavailable",
  "import_nothing_found",
  "import_too_many_images",
  "import_too_large",
  "forbidden_client",
  "not_found",
  "internal",
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];

export function isErrorCode(value: unknown): value is ErrorCode {
  return typeof value === "string" && (ERROR_CODES as readonly string[]).includes(value);
}

/**
 * Estado HTTP sugerido para cada código. La API lo usa por defecto en su error handler.
 * - 400: datos de entrada no válidos (incluido `validation_failed`).
 * - 404: recurso inexistente o de otro negocio (no se revela su existencia).
 * - 409: conflicto con el estado actual (slug ocupado, email ya registrado, cuenta sin
 *   verificar con el email de Google).
 */
export const ERROR_HTTP_STATUS = {
  not_authenticated: 401,
  not_owner: 403,
  not_member: 404,
  invalid_name: 400,
  invalid_location: 400,
  invalid_email: 400,
  email_exists: 409,
  account_exists_unverified: 409,
  slug_taken: 409,
  slug_invalid: 400,
  slug_reserved: 400,
  premium_template: 403,
  template_not_found: 400,
  invalid_languages: 400,
  invalid_color: 400,
  invalid_font: 400,
  invalid_price: 400,
  translations_invalid: 400,
  invalid_ids: 400,
  category_not_found: 404,
  dish_not_found: 404,
  invalid_allergen: 400,
  invalid_qr_design: 400,
  invalid_qr_title: 400,
  qr_low_contrast: 400,
  invalid_path: 400,
  invalid_image_type: 415,
  image_too_large: 413,
  upload_invalid: 400,
  invalid_credentials: 401,
  email_not_confirmed: 403,
  weak_password: 400,
  token_invalid: 400,
  oauth_unavailable: 503,
  oauth_failed: 400,
  rate_limited: 429,
  validation_failed: 400,
  ai_unavailable: 502,
  import_nothing_found: 422,
  import_too_many_images: 400,
  import_too_large: 413,
  forbidden_client: 403,
  not_found: 404,
  internal: 500,
} as const satisfies Record<ErrorCode, number>;

/**
 * Errores por campo. Clave: ruta del campo con puntos (`translations.es.name`, `price`);
 * valor: un `ErrorCode` (la web lo traduce igual que el código principal).
 */
export type FieldErrors = Record<string, ErrorCode>;

export type ApiErrorBody = {
  error: {
    code: ErrorCode;
    message: string;
    field_errors?: FieldErrors;
  };
};

export function isApiErrorBody(value: unknown): value is ApiErrorBody {
  if (!value || typeof value !== "object") return false;
  const error = (value as { error?: unknown }).error;
  if (!error || typeof error !== "object") return false;
  const { code, message } = error as { code?: unknown; message?: unknown };
  return isErrorCode(code) && typeof message === "string";
}

/** Forma mínima de un issue de zod (evita acoplar este módulo a los tipos internos de zod). */
export type ValidationIssue = { path: readonly PropertyKey[]; message: string };

/**
 * Convierte los issues de validación de los esquemas de este paquete en código + errores
 * por campo. Convención: los esquemas de `@cartela/shared` ponen un `ErrorCode` como
 * mensaje de cada regla de negocio (p. ej. `invalid_name`); lo que no lo sea (tipos
 * inesperados, objetos mal formados) cuenta como `validation_failed`.
 *
 * El código principal es el del primer issue (orden de declaración del esquema).
 */
export function issuesToApiError(issues: readonly ValidationIssue[]): {
  code: ErrorCode;
  field_errors: FieldErrors;
} {
  const field_errors: FieldErrors = {};
  for (const issue of issues) {
    const key = issue.path.map(String).join(".") || "_";
    if (!(key in field_errors)) {
      field_errors[key] = isErrorCode(issue.message) ? issue.message : "validation_failed";
    }
  }
  const first = issues[0];
  const code: ErrorCode = first && isErrorCode(first.message) ? first.message : "validation_failed";
  return { code, field_errors };
}
