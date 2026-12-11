/**
 * Reglas de slug (antiguas `private.is_valid_slug_format` e `is_reserved_slug`):
 * 3–60 caracteres, `^[a-z0-9]+(-[a-z0-9]+)*$` y no reservado.
 * Que esté ocupado (`slug_taken`) solo lo sabe la BD.
 */
export const SLUG_MIN_LENGTH = 3;
export const SLUG_MAX_LENGTH = 60;
export const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export const RESERVED_SLUGS: readonly string[] = [
  "admin",
  "api",
  "app",
  "auth",
  "c",
  "panel",
  "login",
  "registro",
  "onboarding",
  "invitacion",
  "ayuda",
  "soporte",
  "static",
  "assets",
  "www",
];

export type SlugError = "slug_invalid" | "slug_reserved";

/** Forma canónica de un slug recibido: sin espacios en los extremos y en minúsculas. */
export function normalizeSlug(value: string): string {
  return value.trim().toLowerCase();
}

export function isValidSlugFormat(slug: string): boolean {
  return slug.length >= SLUG_MIN_LENGTH && slug.length <= SLUG_MAX_LENGTH && SLUG_PATTERN.test(slug);
}

export function isReservedSlug(slug: string): boolean {
  return RESERVED_SLUGS.includes(slug.toLowerCase());
}

/**
 * Error de formato/reserva de un slug ya normalizado, en el mismo orden que la BD:
 * primero el formato y después los reservados (así "c" es `slug_invalid`).
 */
export function slugError(slug: string): SlugError | null {
  if (!isValidSlugFormat(slug)) return "slug_invalid";
  if (isReservedSlug(slug)) return "slug_reserved";
  return null;
}
