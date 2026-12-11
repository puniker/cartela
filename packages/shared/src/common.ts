/**
 * Formatos y límites comunes sin dependencias: válidos en el JS de cliente.
 * Los esquemas zod que los usan están en `./schemas`.
 */

/** UUID con el formato 8-4-4-4-12 (sin exigir versión). */
export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value);
}

/** Precio máximo en euros: el de la antigua columna `numeric(10, 2)`. */
export const MAX_PRICE = 99_999_999.99;

/** Precio en euros válido: número finito, ≥ 0, ≤ `MAX_PRICE` y con 2 decimales como máximo. */
export function isValidPrice(value: unknown): value is number {
  if (typeof value !== "number" || !Number.isFinite(value)) return false;
  if (value < 0 || value > MAX_PRICE) return false;
  const cents = value * 100;
  return Math.abs(cents - Math.round(cents)) < 1e-6;
}

/** Longitud máxima de una clave de almacenamiento (`logo_path`, `image_path`). */
export const STORAGE_KEY_MAX_LENGTH = 512;

/** Máximo de ids en una petición de reordenación. */
export const MAX_REORDER_IDS = 1000;
