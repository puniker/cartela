/**
 * Visitas de la carta (specs/visitas/spec.md): constantes y helpers sin dependencias, válidos
 * en el JS de cliente (el contador de la carta pública). Los esquemas zod están en
 * `./schemas` (`schemas/visits.ts`).
 */

/** Cómo llega el visitante: escaneando el QR (URL con `#qr`) o por cualquier otro enlace. */
export const VISIT_SOURCES = ["qr", "link"] as const;
export type VisitSource = (typeof VISIT_SOURCES)[number];

/** Zona horaria de las fechas y horas locales de las visitas y de los meses de las estadísticas. */
export const VISIT_TIME_ZONE = "Europe/Madrid";

/** Mes de las estadísticas: `YYYY-MM`. */
export const VISIT_MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

/** Primer mes que se puede pedir (ningún local es anterior; evita años sin sentido como `0000`). */
export const VISIT_MIN_MONTH = "2000-01";

/** Idioma del móvil ya normalizado: subetiqueta primaria de BCP 47 (`es`, `en`, `ast`…). */
export const DEVICE_LANGUAGE_PATTERN = /^[a-z]{2,3}$/;

/** Longitud máxima que se mira de `navigator.language` (un tag BCP 47 real es mucho más corto). */
const DEVICE_LANGUAGE_MAX_INPUT = 64;

/**
 * Idioma principal del móvil a partir de `navigator.language`: minúsculas y subetiqueta
 * primaria (`en-GB` → `en`, `zh_Hant` → `zh`). Lo que no sea un idioma de 2–3 letras
 * (vacío, `i-klingon`, `x`, basura) → `null` («idioma desconocido»), nunca un error.
 */
export function normalizeDeviceLanguage(value: string | null | undefined): string | null {
  if (typeof value !== "string" || value.length > DEVICE_LANGUAGE_MAX_INPUT) return null;
  const primary = value.trim().toLowerCase().split(/[-_]/, 1)[0] ?? "";
  return DEVICE_LANGUAGE_PATTERN.test(primary) ? primary : null;
}
