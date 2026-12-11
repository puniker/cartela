import { RESERVED_SLUGS, SLUG_MAX_LENGTH, SLUG_MIN_LENGTH, SLUG_PATTERN } from "@cartela/shared/slug";

/*
 * Slugs en la UI: `slugify` y mensajes de validación en cliente. Las reglas (3–60,
 * `^[a-z0-9]+(-[a-z0-9]+)*$`, reservados) vienen de `@cartela/shared/slug`.
 */

/**
 * Convierte un nombre en slug: minúsculas, sin tildes ni diacríticos, "ñ" → "n",
 * "ç" → "c", "l·l" → "ll", "&" → "y", cualquier otro carácter → guion, sin guiones
 * repetidos ni en los extremos, recortado a 60 caracteres sin dejar guion final.
 */
export function slugify(input: string): string {
  const slug = input
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/ß/g, "ss")
    .replace(/[æ]/g, "ae")
    .replace(/[œ]/g, "oe")
    .replace(/ø/g, "o")
    .replace(/ł/g, "l")
    .replace(/[·•]/g, "")
    .replace(/&/g, " y ")
    .replace(/['’`´]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug.slice(0, SLUG_MAX_LENGTH).replace(/-+$/g, "");
}

export type SlugProblem = "too_short" | "too_long" | "invalid" | "reserved";

/** Validación de formato en cliente (la disponibilidad real la decide la API). */
export function getSlugProblem(slug: string): SlugProblem | null {
  // Primero reservados (incluye "c", que además es corto): el mensaje es más útil.
  if (RESERVED_SLUGS.includes(slug)) return "reserved";
  if (slug.length < SLUG_MIN_LENGTH) return "too_short";
  if (slug.length > SLUG_MAX_LENGTH) return "too_long";
  if (!SLUG_PATTERN.test(slug)) return "invalid";
  return null;
}

export const SLUG_PROBLEM_MESSAGES: Record<SlugProblem, string> = {
  too_short: `La dirección debe tener al menos ${SLUG_MIN_LENGTH} caracteres.`,
  too_long: `La dirección no puede superar los ${SLUG_MAX_LENGTH} caracteres.`,
  invalid: "Usa solo letras minúsculas sin tildes, números y guiones (sin guion al principio ni al final).",
  reserved: "Esa dirección está reservada. Elige otra.",
};
