import { isUuid } from "@cartela/shared/common";
import type { ErrorCode } from "@cartela/shared/errors";
import { MAX_IMAGE_BYTES, isAllowedImageType, type AllowedImageType } from "@cartela/shared/images";

/** Lo que envía el cliente para pedir un ticket de subida. */
export type UploadRequestInput =
  | { kind: "logo"; contentType: string; size: number }
  | { kind: "dish_image"; dishId: string; contentType: string; size: number };

export type CheckedUploadRequest =
  | { kind: "logo"; contentType: AllowedImageType; size: number }
  | { kind: "dish_image"; dishId: string; contentType: AllowedImageType; size: number };

/**
 * Comprobación previa (mismas reglas y códigos que `uploadTicketRequestSchema` de
 * `@cartela/shared`, con los subpaths puros: sin zod en el cliente). La API la repite.
 */
export function validateUploadRequest(
  input: unknown,
): { ok: true; data: CheckedUploadRequest } | { ok: false; code: ErrorCode } {
  if (!input || typeof input !== "object") return { ok: false, code: "validation_failed" };
  const raw = input as Record<string, unknown>;
  const kind = raw.kind;
  if (kind !== "logo" && kind !== "dish_image") return { ok: false, code: "validation_failed" };
  if (!isAllowedImageType(raw.contentType)) return { ok: false, code: "invalid_image_type" };
  const size = raw.size;
  if (typeof size !== "number" || !Number.isInteger(size) || size <= 0) return { ok: false, code: "validation_failed" };
  if (size > MAX_IMAGE_BYTES[kind]) return { ok: false, code: "image_too_large" };

  if (kind === "logo") return { ok: true, data: { kind, contentType: raw.contentType, size } };
  if (!isUuid(raw.dishId)) return { ok: false, code: "dish_not_found" };
  return { ok: true, data: { kind, dishId: raw.dishId.toLowerCase(), contentType: raw.contentType, size } };
}
