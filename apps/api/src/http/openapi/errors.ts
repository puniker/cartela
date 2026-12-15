import { ERROR_CODES, ERROR_HTTP_STATUS, type ErrorCode } from "@cartela/shared";
import { z } from "zod";

/** Significado de cada código (para la documentación; la web traduce por `code`). */
const ERROR_DESCRIPTIONS: Record<ErrorCode, string> = {
  not_authenticated: "Falta la sesión (`Authorization: Bearer`) o ha caducado.",
  not_owner: "La acción es solo para el dueño del local.",
  not_member: "El local no existe o el usuario no es miembro (no se revela cuál de las dos).",
  invalid_name: "Nombre del local vacío o demasiado largo.",
  invalid_location: "Ubicación demasiado larga.",
  invalid_email: "Email con formato no válido.",
  email_exists: "Ya existe una cuenta con ese email.",
  account_exists_unverified:
    "Ya existe una cuenta con ese email sin verificar: no se vincula Google; hay que entrar con la contraseña o recuperarla.",
  slug_taken: "El slug lo usa otro local o es un slug antiguo suyo (redirección de QR impresos).",
  slug_invalid: "El slug no cumple el formato.",
  slug_reserved: "El slug está reservado.",
  premium_template: "La plantilla necesita el plan Pro.",
  template_not_found: "La plantilla no existe.",
  invalid_languages: "Idiomas no válidos: `es` siempre activo y el idioma por defecto entre los activos.",
  invalid_color: "Color que no es `#RRGGBB`.",
  invalid_font: "Tipografía fuera de la lista (`serif`, `sans`, `rounded`).",
  invalid_price: "Precio negativo, con más de 2 decimales o demasiado alto.",
  translations_invalid: "Traducciones no válidas (`es.name` obligatorio, idiomas y campos permitidos, longitudes).",
  invalid_ids: "La lista de ids no es exactamente el conjunto actual (o tiene repetidos).",
  category_not_found: "La categoría no existe en este local.",
  dish_not_found: "El plato no existe en este local.",
  invalid_allergen: "Código de alérgeno desconocido.",
  invalid_qr_design:
    "Diseño de QR no válido: versión, estilo, posición del título, icono o tamaño del icono (0,12–0,30) fuera de rango, o claves desconocidas.",
  invalid_qr_title: "Título del QR de más de 40 caracteres, o vacío con una posición distinta de `none`.",
  qr_low_contrast: "Contraste entre los módulos y el fondo del QR por debajo de 2:1 (no se puede escanear).",
  invalid_path: "La ruta de la imagen no pertenece a este local/plato o el fichero no existe.",
  invalid_image_type: "Tipo de imagen no admitido o que no coincide con el contenido (solo PNG, JPEG y WebP).",
  image_too_large: "La imagen supera el tamaño máximo.",
  upload_invalid: "Ticket de subida no válido, caducado o ya usado.",
  invalid_credentials: "Email o contraseña incorrectos.",
  email_not_confirmed: "Reservado (la verificación del email es opcional y no se emite).",
  weak_password: "La contraseña no cumple la política (8–128 caracteres).",
  token_invalid: "Enlace (token) no válido, caducado o ya usado.",
  oauth_unavailable: "El acceso con Google no está configurado.",
  oauth_failed: "Fallo en el intercambio con Google (state, code o id_token no válidos).",
  rate_limited: "Demasiadas peticiones desde esta IP: inténtalo más tarde.",
  validation_failed: "Datos de entrada no válidos (tipos, formato o JSON mal formado).",
  ai_unavailable: "El servicio de IA no está disponible, falló, respondió algo no válido o tardó más de 60 s.",
  import_nothing_found: "La IA no encontró ninguna categoría con platos en las fotos.",
  import_too_many_images: "Más de 6 fotos en la propuesta de importación.",
  import_too_large: "La importación supera 40 categorías o 400 platos: no se ha guardado ni borrado nada.",
  forbidden_client: "Falta la cabecera `X-Internal-Key` o no es válida.",
  not_found: "Recurso o ruta inexistente.",
  internal: "Error interno (sin detalles).",
};

/** Errores comunes a toda ruta `/v1/*` (clave interna, rate limit y error interno). */
export const INTERNAL_ERRORS = ["forbidden_client", "rate_limited", "internal"] as const satisfies readonly ErrorCode[];

/** Además, con sesión. */
export const SESSION_ERRORS = [...INTERNAL_ERRORS, "not_authenticated"] as const satisfies readonly ErrorCode[];

/** Además, con `:businessId` (miembro del local). */
export const TENANT_ERRORS = [...SESSION_ERRORS, "not_member"] as const satisfies readonly ErrorCode[];

type ErrorStatus = (typeof ERROR_HTTP_STATUS)[ErrorCode];

const fieldErrorsSchema = z.record(z.string(), z.enum(ERROR_CODES)).meta({
  id: "FieldErrors",
  description: "Errores por campo: ruta con puntos (`translations.es.name`) → código.",
});

function errorBodySchema(codes: readonly [ErrorCode, ...ErrorCode[]]) {
  const lines = codes.map((code) => `- \`${code}\`: ${ERROR_DESCRIPTIONS[code]}`);
  return z
    .object({
      error: z.object({
        code: z.enum(codes),
        message: z.string().describe("Mensaje para logs; la web traduce por `code`."),
        field_errors: fieldErrorsSchema.optional(),
      }),
    })
    .describe(lines.join("\n"));
}

/**
 * Respuestas de error (`ApiErrorBody`) de una ruta a partir de sus códigos posibles,
 * agrupadas por el estado HTTP de `ERROR_HTTP_STATUS`.
 */
export function errorResponses(...groups: ReadonlyArray<readonly ErrorCode[]>) {
  const byStatus = new Map<ErrorStatus, ErrorCode[]>();
  for (const code of new Set(groups.flat())) {
    const status = ERROR_HTTP_STATUS[code];
    byStatus.set(status, [...(byStatus.get(status) ?? []), code]);
  }

  const responses: Partial<Record<ErrorStatus, ReturnType<typeof errorBodySchema>>> = {};
  for (const [status, codes] of [...byStatus].sort(([a], [b]) => a - b)) {
    responses[status] = errorBodySchema(codes as [ErrorCode, ...ErrorCode[]]);
  }
  return responses;
}
