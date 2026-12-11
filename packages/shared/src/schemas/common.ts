import { z } from "zod";

import { MAX_REORDER_IDS, STORAGE_KEY_MAX_LENGTH, UUID_PATTERN, isValidPrice } from "../common";
import type { ErrorCode } from "../errors";

/**
 * Identificador UUID; sale en minúsculas (la API los genera así y SQLite compara `TEXT`
 * distinguiendo mayúsculas). `code` es el error que se devuelve si no es válido.
 */
export function uuidSchema(code: ErrorCode) {
  return z.string({ error: code }).regex(UUID_PATTERN, { error: code }).toLowerCase();
}

/**
 * Precio en euros con 2 decimales como máximo, ≥ 0. `null` = "según mercado".
 * Sale redondeado a céntimos (elimina el ruido de coma flotante: 0.1 + 0.2).
 */
export const priceSchema = z
  .number({ error: "invalid_price" })
  .refine(isValidPrice, { error: "invalid_price" })
  .transform((value) => Math.round(value * 100) / 100)
  .nullable();

/** Ruta (clave de almacenamiento) de una imagen ya subida, o `null` para quitarla. */
export const storageKeyPathSchema = z
  .string({ error: "invalid_path" })
  .min(1, { error: "invalid_path" })
  .max(STORAGE_KEY_MAX_LENGTH, { error: "invalid_path" })
  .nullable();

/** Lista de ids para reordenar: UUID sin repetidos. Que sea el conjunto actual lo comprueba la API. */
export const reorderRequestSchema = z.object({
  ids: z
    .array(uuidSchema("invalid_ids"), { error: "invalid_ids" })
    .max(MAX_REORDER_IDS, { error: "invalid_ids" })
    .refine((ids) => new Set(ids).size === ids.length, { error: "invalid_ids" }),
});
export type ReorderRequest = z.input<typeof reorderRequestSchema>;

/** Body de `PUT …/logo` y `PUT …/image`. */
export const setImagePathRequestSchema = z.object({
  path: storageKeyPathSchema,
});
export type SetImagePathRequest = z.input<typeof setImagePathRequestSchema>;
