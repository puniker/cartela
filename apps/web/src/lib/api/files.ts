import {
  ALLOWED_IMAGE_TYPES,
  MAX_IMAGE_BYTES,
  isAllowedImageType,
  publicFileUrl,
  type AllowedImageType,
  type UploadKind,
} from "@cartela/shared/images";

import { getApiPublicUrl } from "@/lib/env";

/*
 * Imágenes públicas (logos y fotos de platos) y validación de ficheros en cliente.
 * Módulo puro: válido en cliente y servidor. Las claves (`logos/{business_id}/…`,
 * `dish-images/{business_id}/{dish_id}/…`) las genera siempre la API; aquí solo se
 * construye la URL `${NEXT_PUBLIC_API_PUBLIC_URL}/files/<clave>`.
 */

export { ALLOWED_IMAGE_TYPES, MAX_IMAGE_BYTES, type AllowedImageType, type UploadKind };

/** URL pública de un fichero, o `null` si no hay clave o no está configurada la URL de la API. */
export function getFileUrl(key: string | null | undefined): string | null {
  const base = getApiPublicUrl();
  if (!base) return null;
  return publicFileUrl(base, key);
}

export function getLogoUrl(logoPath: string | null | undefined): string | null {
  return getFileUrl(logoPath);
}

export function getDishImageUrl(imagePath: string | null | undefined): string | null {
  return getFileUrl(imagePath);
}

/** Tamaño máximo en MB para los textos de ayuda (2 para logos, 5 para fotos). */
export function maxImageMegabytes(kind: UploadKind): number {
  return Math.round(MAX_IMAGE_BYTES[kind] / 1024 / 1024);
}

export type ImageValidation = { ok: true; type: AllowedImageType } | { ok: false; error: string };

/** Validación en cliente (UX). La API vuelve a comprobar tipo, tamaño real y firma del fichero. */
export function validateImageFile(file: { type: string; size: number }, kind: UploadKind): ImageValidation {
  if (!isAllowedImageType(file.type)) {
    return { ok: false, error: "Formato no admitido. Usa una imagen PNG, JPG o WebP." };
  }
  if (file.size > MAX_IMAGE_BYTES[kind]) {
    return { ok: false, error: `La imagen pesa demasiado. Máximo ${maxImageMegabytes(kind)} MB.` };
  }
  if (file.size === 0) return { ok: false, error: "El fichero está vacío." };
  return { ok: true, type: file.type };
}
