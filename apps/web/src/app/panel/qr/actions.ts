"use server";

import { isUuid } from "@cartela/shared/common";
import type { QrDesignResponse } from "@cartela/shared/schemas";
import { revalidatePath } from "next/cache";

import type { ActionResult } from "@/lib/actions";
import { isApiError } from "@/lib/api/server";
import { getMembershipFor } from "@/lib/auth/session";
import { mapApiError, mapFieldErrors, messageForCode } from "@/lib/errors";
import { putQrDesign } from "@/lib/qr-design/api";
import { parseQrDesignPayload } from "@/lib/qr-design/editor-state";

/**
 * Guarda el diseño del QR del local (`PUT /v1/businesses/:id/qr-design`). Administrador y
 * personal (`qr:write`; la API lo vuelve a comprobar). El `FormData` lleva `business_id` y
 * `design` (JSON del diseño en edición), que se reenvía con exactamente las 11 claves.
 *
 * No revalida la carta pública (`revalidateMenu`): el QR no forma parte de ella. Sí revalida
 * `/panel`, cuyo inicio pinta el QR guardado. Devuelve el diseño normalizado por la API
 * (colores en mayúsculas, título recortado) para que el editor pase a «guardado».
 * `fieldErrors` usa las claves del diseño (`foreground`, `background`, `title_text`…).
 */
export async function saveQrDesignAction(
  _prev: ActionResult<QrDesignResponse> | null,
  formData: FormData,
): Promise<ActionResult<QrDesignResponse>> {
  const businessId = formData.get("business_id");
  if (typeof businessId !== "string" || !isUuid(businessId)) {
    return { ok: false, error: messageForCode("not_member") };
  }
  const membership = await getMembershipFor(businessId, { permission: "qr:write" });
  if (!membership) return { ok: false, error: messageForCode("not_member") };

  const design = parseQrDesignPayload(formData.get("design"));
  if (!design) return { ok: false, error: messageForCode("invalid_qr_design") };

  try {
    const response = await putQrDesign(businessId, design);
    // El inicio del panel pinta el QR con el diseño guardado. No hay `'use cache'` en el panel:
    // lo que se queda viejo es la caché del router del cliente, y `revalidatePath` desde una
    // server action hace que esa página se vuelva a pedir al volver a ella. `/panel/qr` no lo
    // necesita: el editor ya pasa a «guardado» con la respuesta y al recargar se pide de nuevo.
    revalidatePath("/panel");
    return { ok: true, data: response };
  } catch (error) {
    if (!isApiError(error)) return { ok: false, error: mapApiError(error) };
    const fieldErrors = mapFieldErrors(error.fieldErrors);
    const fieldMessages = Object.values(fieldErrors);
    // `validation_failed` dice «Revisa los datos del formulario»; el primer error por campo
    // explica mejor qué pasa (sale también en el toast).
    const message =
      error.code === "validation_failed" && fieldMessages.length > 0 ? fieldMessages[0]! : mapApiError(error);
    return { ok: false, error: message, fieldErrors: fieldMessages.length > 0 ? fieldErrors : undefined };
  }
}
