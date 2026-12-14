"use server";

import { apiRoutes } from "@cartela/shared/api-routes";
import { isUuid } from "@cartela/shared/common";
import { IMPORT_AI_TIMEOUT_MS, IMPORT_MAX_IMAGES, IMPORT_MAX_IMAGE_BYTES } from "@cartela/shared/menu-import";
import type { ImportProposal, ImportResult } from "@cartela/shared/schemas";
import { refresh } from "next/cache";
import { cookies } from "next/headers";

import type { ActionResult } from "@/lib/actions";
import { apiFetch } from "@/lib/api/server";
import { SESSION_COOKIE } from "@/lib/cookies";
import { errorCodeOf } from "@/lib/errors";
import { isAcceptedPhoto } from "@/lib/menu-editor/import-images";
import { IMPORT_NO_PHOTOS, importErrorMessage } from "@/lib/menu-editor/import-messages";
import { importInputError, type ImportActionInput } from "@/lib/menu-editor/import-review";
import { revalidateMenu } from "@/lib/menu/revalidate";

/*
 * «Importar desde foto». Las dos acciones llaman a la API con la sesión del usuario (la API
 * exige `menu:import`, solo admin, y filtra por `business_id`); ninguna llamada a la API ni a la
 * IA sale del navegador.
 *   - `proposeMenuImportAction`: solo lectura. No escribe nada, no llama a `revalidateMenu`.
 *   - `importMenuAction`: SUSTITUYE toda la carta. Exige `confirmReplace === true` (el paso de
 *     confirmación destructiva del diálogo) y envía `confirm_replace: true`.
 */

/** Margen sobre el máximo de la IA para que el error de la API llegue antes que el corte local. */
const PROPOSAL_TIMEOUT_MS = IMPORT_AI_TIMEOUT_MS + 10_000;

function fail(code: string): ActionResult<never> {
  return { ok: false, error: importErrorMessage(code) };
}

async function precheck(businessId: unknown): Promise<ActionResult<never> | null> {
  if (!isUuid(businessId)) return fail("not_member");
  if (!(await cookies()).get(SESSION_COOKIE)?.value) return fail("not_authenticated");
  return null;
}

/** Lee las fotos reducidas por el navegador (campo `images`) y las reenvía a la API. */
export async function proposeMenuImportAction(
  businessId: string,
  formData: FormData,
): Promise<ActionResult<ImportProposal>> {
  const denied = await precheck(businessId);
  if (denied) return denied;

  const photos = formData.getAll("images").filter((entry): entry is File => entry instanceof File);
  if (photos.length === 0) return { ok: false, error: IMPORT_NO_PHOTOS };
  if (photos.length > IMPORT_MAX_IMAGES) return fail("import_too_many_images");
  if (photos.some((photo) => !isAcceptedPhoto(photo))) return fail("invalid_image_type");
  if (photos.some((photo) => photo.size === 0 || photo.size > IMPORT_MAX_IMAGE_BYTES)) return fail("image_too_large");

  const body = new FormData();
  for (const photo of photos) body.append("images", photo, photo.name);

  try {
    const proposal = await apiFetch<ImportProposal>(apiRoutes.menuImportProposal(businessId), {
      method: "POST",
      body,
      timeoutMs: PROPOSAL_TIMEOUT_MS,
    });
    return { ok: true, data: proposal };
  } catch (error) {
    // Cualquier fallo (red, timeout, proveedor) deja la carta intacta: es solo lectura.
    const code = errorCodeOf(error);
    return fail(code === "network_error" ? "ai_unavailable" : (code ?? "ai_unavailable"));
  }
}

/** Sustituye la carta por la revisada. Solo se llama tras la confirmación destructiva. */
export async function importMenuAction(
  businessId: string,
  input: ImportActionInput,
  confirmReplace: boolean,
): Promise<ActionResult<ImportResult>> {
  const denied = await precheck(businessId);
  if (denied) return denied;
  if (confirmReplace !== true) return fail("validation_failed");

  const problem = importInputError(input);
  if (problem) return fail(problem);

  try {
    const result = await apiFetch<ImportResult>(apiRoutes.menuImport(businessId), {
      method: "POST",
      body: { language: input.language, confirm_replace: true, categories: input.categories },
    });
    revalidateMenu(businessId);
    refresh();
    return { ok: true, data: result };
  } catch (error) {
    return fail(errorCodeOf(error) ?? "internal");
  }
}
