"use client";

import type { UploadCompletedResponse } from "@cartela/shared/schemas";

import { mapApiError, NETWORK_ERROR } from "@/lib/errors";
import { requestImageUploadAction } from "@/lib/uploads/actions";

import { apiErrorFromBody, readJson } from "./api-error";
import { validateImageFile } from "./files";

export type UploadResult = { ok: true; path: string } | { ok: false; error: string };

export type UploadTarget = { businessId: string } & ({ kind: "logo" } | { kind: "dish_image"; dishId: string });

/**
 * Sube una imagen desde el navegador (plan §7):
 *   1. valida tipo y tamaño (UX);
 *   2. pide un ticket con una server action (`requestImageUploadAction`);
 *   3. `PUT upload_url` con el fichero directamente a la API (Vercel limita el cuerpo de una
 *      función a 4,5 MB y las fotos admiten 5 MB).
 * Después hay que guardar la ruta con `setBusinessLogoAction` o `setDishImageAction`, que
 * revalidan la carta pública.
 */
export async function uploadImage(target: UploadTarget, file: File): Promise<UploadResult> {
  const check = validateImageFile(file, target.kind);
  if (!check.ok) return check;

  const ticket = await requestImageUploadAction(
    target.businessId,
    target.kind === "logo"
      ? { kind: "logo", contentType: check.type, size: file.size }
      : { kind: "dish_image", dishId: target.dishId, contentType: check.type, size: file.size },
  );
  if (!ticket.ok) return ticket;

  let response: Response;
  try {
    response = await fetch(ticket.data.uploadUrl, {
      method: "PUT",
      headers: { "Content-Type": check.type },
      body: file,
      // El ticket ya autoriza la subida: nada de cookies hacia la API.
      credentials: "omit",
    });
  } catch {
    return { ok: false, error: NETWORK_ERROR };
  }

  const body = await readJson(response);
  if (!response.ok) return { ok: false, error: mapApiError(apiErrorFromBody(response.status, body)) };
  const path = (body as Partial<UploadCompletedResponse> | null)?.path;
  return { ok: true, path: typeof path === "string" && path ? path : ticket.data.path };
}
