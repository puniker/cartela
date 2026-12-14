import { isErrorCode, type ErrorCode } from "@cartela/shared/errors";

/**
 * Traducción ÚNICA de los errores de la API a mensajes en castellano, siempre por `code`
 * (el `message` de la API es solo para logs). Módulo puro: válido en cliente y servidor.
 */

export const GENERIC_ERROR = "Algo no ha ido bien. Inténtalo de nuevo en unos segundos.";
export const NETWORK_ERROR = "No hay conexión con el servidor. Comprueba tu conexión e inténtalo de nuevo.";
export const NOT_CONFIGURED_ERROR =
  "La aplicación no está configurada (falta la conexión con el servidor). Inténtalo más tarde.";
export const GOOGLE_UNAVAILABLE =
  "El acceso con Google todavía no está disponible. Entra con tu email y contraseña.";

const MIN_PASSWORD = 8;
const MAX_PASSWORD = 128;

export const ERROR_MESSAGES = {
  not_authenticated: "Tu sesión ha caducado. Vuelve a iniciar sesión.",
  not_owner: "Solo el administrador del local puede hacer esto.",
  not_member: "No tienes acceso a este local.",
  invalid_name: "El nombre del local es obligatorio y no puede superar los 80 caracteres.",
  invalid_location: "La ubicación no puede superar los 200 caracteres.",
  invalid_email: "El email no es válido.",
  slug_taken: "Esa dirección ya está en uso. Prueba con otra.",
  slug_invalid:
    "La dirección solo puede tener letras minúsculas sin tildes, números y guiones (de 3 a 60 caracteres).",
  slug_reserved: "Esa dirección está reservada. Elige otra.",
  premium_template: "Esa plantilla todavía no está disponible. Elige una de las demás.",
  template_not_found: "Esa plantilla no existe. Elige una de las disponibles.",
  invalid_languages: "El castellano debe estar activo y el idioma por defecto debe ser uno de los activos.",
  invalid_color: "El color debe tener el formato #RRGGBB.",
  invalid_font: "Elige una de las tipografías disponibles.",
  invalid_qr_design: "El diseño del QR no es válido. Recarga la página e inténtalo de nuevo.",
  invalid_qr_title: "Escribe el título (hasta 40 caracteres) o elige «Sin título».",
  qr_low_contrast: "El contraste entre los colores del QR es demasiado bajo para que se pueda leer.",
  invalid_price: "El precio no es válido: usa un número positivo con dos decimales como máximo.",
  translations_invalid:
    "Revisa los textos: el nombre en castellano es obligatorio (máximo 150 caracteres) y la descripción admite hasta 1000.",
  invalid_ids: "El orden enviado no coincide con los elementos actuales. Recarga la página e inténtalo de nuevo.",
  category_not_found: "La categoría no existe o ya no tienes acceso a ella.",
  dish_not_found: "El plato no existe o ya no tienes acceso a él.",
  invalid_allergen: "Alguno de los alérgenos seleccionados no es válido.",
  invalid_path: "La imagen no se ha encontrado. Vuelve a subirla.",
  invalid_image_type: "Formato de imagen no admitido. Usa PNG, JPG o WebP.",
  image_too_large: "La imagen es demasiado grande.",
  upload_invalid: "La subida ha caducado o no es válida. Vuelve a intentarlo.",
  invalid_credentials: "Email o contraseña incorrectos.",
  // Reservado (la API ya no lo emite, plan Anexo C).
  email_not_confirmed: "Todavía no has confirmado tu email. Revisa tu bandeja de entrada (y la carpeta de spam).",
  email_exists: "Ya existe una cuenta con ese email. Inicia sesión o recupera tu contraseña.",
  account_exists_unverified:
    "Ya tienes una cuenta con este email creada con contraseña. Entra con tu email y contraseña, o usa «He olvidado mi contraseña». Después podrás entrar también con Google.",
  weak_password: `La contraseña debe tener al menos ${MIN_PASSWORD} caracteres (y como máximo ${MAX_PASSWORD}).`,
  token_invalid: "El enlace ha caducado o ya se ha usado. Solicita uno nuevo.",
  oauth_unavailable: GOOGLE_UNAVAILABLE,
  oauth_failed: "No se ha podido iniciar sesión con Google. Inténtalo de nuevo o entra con tu email.",
  rate_limited: "Has hecho demasiados intentos. Espera unos minutos e inténtalo de nuevo.",
  validation_failed: "Revisa los datos del formulario.",
  ai_unavailable: "No hemos podido leer la carta ahora mismo. Inténtalo de nuevo en unos minutos.",
  import_nothing_found:
    "No hemos encontrado platos en las fotos. Prueba con fotos más nítidas, con buena luz y que enseñen la carta entera.",
  import_too_many_images: "Puedes subir hasta 6 fotos.",
  import_too_large:
    "La carta es demasiado grande para importarla de una vez (máximo 40 categorías y 400 platos). Quita algunas e inténtalo de nuevo.",
  forbidden_client: "El servicio no está disponible en este momento. Inténtalo de nuevo más tarde.",
  not_found: "No se ha encontrado el elemento o no tienes acceso a él.",
  internal: GENERIC_ERROR,
} as const satisfies Record<ErrorCode, string>;

/** `code` de un error (ApiError o cualquier objeto con `code`), si lo tiene. */
export function errorCodeOf(error: unknown): string | null {
  if (!error || typeof error !== "object") return null;
  const code = (error as { code?: unknown }).code;
  return typeof code === "string" ? code : null;
}

/** Mensaje en castellano para un código de la API o los internos del cliente. */
export function messageForCode(code: string | null | undefined): string {
  if (isErrorCode(code)) return ERROR_MESSAGES[code];
  if (code === "network_error") return NETWORK_ERROR;
  if (code === "not_configured") return NOT_CONFIGURED_ERROR;
  return GENERIC_ERROR;
}

/** Cualquier error (ApiError, red, desconocido) → mensaje en castellano. */
export function mapApiError(error: unknown): string {
  return messageForCode(errorCodeOf(error));
}

/**
 * Errores por campo de la API (`{ "slug": "slug_taken" }`) → mensajes en castellano,
 * opcionalmente con las claves renombradas a las del formulario. Los códigos se traducen
 * igual que el principal.
 */
export function mapFieldErrors(
  fieldErrors: Record<string, string> | null | undefined,
  rename: Record<string, string> = {},
): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [key, code] of Object.entries(fieldErrors ?? {})) {
    const target = rename[key] ?? key;
    if (!(target in result)) result[target] = messageForCode(code);
  }
  return result;
}
