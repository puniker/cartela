import {
  MAX_IMAGE_BYTES,
  type AllowedImageType,
  type Permission,
  type UploadCompletedResponse,
  type UploadKind,
  type UploadTicketResponse,
  type uploadTicketRequestSchema,
} from "@cartela/shared";
import type { z } from "zod";

import { AuthorizationPolicy } from "../../../domain/authorization";
import { DomainError } from "../../../domain/errors";
import { detectImageType } from "../../../domain/image-signature";
import { buildStorageKey, type StorageTarget } from "../../../domain/storage-keys";
import type { AppContext, TenantContext } from "../../context";

const MINUTE_MS = 60 * 1000;
export const UPLOAD_TICKET_TTL_MS = 10 * MINUTE_MS;

/** Perfiles de subida (plan §5): permiso necesario y tamaño máximo. La carpeta la fija la clave. */
export const UPLOAD_PROFILES = {
  logo: { permission: "business:update", maxBytes: MAX_IMAGE_BYTES.logo },
  dish_image: { permission: "menu:write", maxBytes: MAX_IMAGE_BYTES.dish_image },
} as const satisfies Record<UploadKind, { permission: Permission; maxBytes: number }>;

/** Bytes de la parte aleatoria del nombre del fichero. */
const FILE_NAME_RANDOM_BYTES = 6;

/**
 * `POST /v1/businesses/:businessId/uploads`: emite un ticket de un solo uso (10 min) para
 * subir directamente desde el navegador. La clave final la genera la API.
 */
export async function requestUpload(
  ctx: AppContext,
  tenant: TenantContext,
  input: z.output<typeof uploadTicketRequestSchema>,
): Promise<UploadTicketResponse> {
  const profile = UPLOAD_PROFILES[input.kind];
  AuthorizationPolicy.assert(tenant.role, profile.permission);
  const { businessId } = tenant;
  const now = ctx.clock.now();

  return ctx.uow.run(async (repos) => {
    let target: StorageTarget;
    if (input.kind === "dish_image") {
      if (!(await repos.dishes.findById(businessId, input.dish_id))) {
        throw new DomainError("dish_not_found", "El plato no existe.");
      }
      target = { kind: "dish_image", businessId, dishId: input.dish_id };
    } else {
      target = { kind: "logo", businessId };
    }

    const storageKey = buildStorageKey(target, input.content_type, now, ctx.tokens.generate(FILE_NAME_RANDOM_BYTES));
    const ticket = ctx.tokens.generate();
    const expiresAt = new Date(now.getTime() + UPLOAD_TICKET_TTL_MS).toISOString();

    await repos.uploadTickets.deleteExpired(now.toISOString());
    await repos.uploadTickets.insert(businessId, {
      id: ctx.ids.uuid(),
      tokenHash: ctx.tokens.hash(ticket),
      businessId,
      userId: tenant.userId,
      kind: input.kind,
      dishId: target.kind === "dish_image" ? target.dishId : null,
      storageKey,
      contentType: input.content_type,
      maxBytes: profile.maxBytes,
      createdAt: now.toISOString(),
      expiresAt,
      usedAt: null,
    });

    const uploadUrl = new URL(`/v1/uploads/${ticket}`, ctx.settings.apiPublicUrl).toString();
    return { upload_url: uploadUrl, path: storageKey, expires_at: expiresAt, max_bytes: profile.maxBytes };
  });
}

/**
 * `PUT /v1/uploads/:ticket`: el ticket se consume en el primer intento (un solo uso,
 * también si el fichero se rechaza). Se comprueban el `Content-Type` del ticket, el
 * tamaño real y la firma real del fichero (PNG/JPEG/WebP; nada de SVG ni HTML).
 */
export async function completeUpload(
  ctx: AppContext,
  input: { ticket: string; contentType: string | null; body: Buffer },
): Promise<UploadCompletedResponse> {
  const now = ctx.clock.now().toISOString();
  const ticket = await ctx.uow.run((repos) => repos.uploadTickets.claim(ctx.tokens.hash(input.ticket), now));
  if (!ticket) throw new DomainError("upload_invalid", "El ticket de subida no es válido, ya se ha usado o ha caducado.");

  if (input.contentType !== ticket.contentType) {
    throw new DomainError("invalid_image_type", "El tipo del fichero no coincide con el del ticket.");
  }
  if (input.body.length > ticket.maxBytes) {
    throw new DomainError("image_too_large", "El fichero supera el tamaño máximo.");
  }
  const detected: AllowedImageType | null = detectImageType(input.body);
  if (detected !== ticket.contentType) {
    throw new DomainError("invalid_image_type", "El contenido del fichero no es una imagen del tipo indicado.");
  }

  await ctx.files.put(ticket.storageKey, input.body, ticket.contentType);
  return { path: ticket.storageKey };
}
