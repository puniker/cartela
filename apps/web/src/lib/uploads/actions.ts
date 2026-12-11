"use server";

import { apiRoutes } from "@cartela/shared/api-routes";
import { isUuid } from "@cartela/shared/common";
import type { UploadTicketRequest, UploadTicketResponse } from "@cartela/shared/schemas";

import type { ActionResult } from "@/lib/actions";
import { apiFetch } from "@/lib/api/server";
import { mapApiError } from "@/lib/errors";

import { validateUploadRequest, type UploadRequestInput } from "./validation";

export type UploadTicket = { uploadUrl: string; path: string };

/**
 * Paso 1 de la subida de una imagen (plan §7): pide a la API un ticket de un solo uso.
 * La API comprueba el permiso (logo: administrador; foto: cualquier miembro y el plato del
 * negocio), el tipo y el tamaño declarado, y genera la clave final. El navegador sube después
 * los bytes con `PUT upload_url` y la ruta se guarda con `setBusinessLogoAction` /
 * `setDishImageAction`, que revalidan la carta.
 */
export async function requestImageUploadAction(
  businessId: string,
  input: UploadRequestInput,
): Promise<ActionResult<UploadTicket>> {
  if (!isUuid(businessId)) return { ok: false, error: mapApiError({ code: "not_member" }) };
  const checked = validateUploadRequest(input);
  if (!checked.ok) return { ok: false, error: mapApiError({ code: checked.code }) };

  const body: UploadTicketRequest =
    checked.data.kind === "logo"
      ? { kind: "logo", content_type: checked.data.contentType, size: checked.data.size }
      : {
          kind: "dish_image",
          dish_id: checked.data.dishId,
          content_type: checked.data.contentType,
          size: checked.data.size,
        };

  try {
    const ticket = await apiFetch<UploadTicketResponse>(apiRoutes.uploads(businessId), { method: "POST", body });
    return { ok: true, data: { uploadUrl: ticket.upload_url, path: ticket.path } };
  } catch (error) {
    return { ok: false, error: mapApiError(error) };
  }
}
