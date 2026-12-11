import { z } from "zod";

import { ALLOWED_IMAGE_TYPES, MAX_IMAGE_BYTES, type UploadKind } from "../images";
import { uuidSchema } from "./common";

const contentTypeSchema = z.enum(ALLOWED_IMAGE_TYPES, { error: "invalid_image_type" });

function sizeSchema(kind: UploadKind) {
  return z
    .int({ error: "validation_failed" })
    .positive({ error: "validation_failed" })
    .max(MAX_IMAGE_BYTES[kind], { error: "image_too_large" });
}

/**
 * `POST /v1/businesses/:businessId/uploads`: pide un ticket de subida.
 * - `logo`: permiso `business:update`.
 * - `dish_image`: permiso `menu:write`; `dish_id` debe ser un plato del negocio.
 * `size` es el que declara el cliente; la API vuelve a comprobar el tamaño real al recibir los bytes.
 */
export const uploadTicketRequestSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("logo"),
    content_type: contentTypeSchema,
    size: sizeSchema("logo"),
  }),
  z.object({
    kind: z.literal("dish_image"),
    dish_id: uuidSchema("dish_not_found"),
    content_type: contentTypeSchema,
    size: sizeSchema("dish_image"),
  }),
]);
export type UploadTicketRequest = z.input<typeof uploadTicketRequestSchema>;

/** 201. `upload_url` es absoluta (`${API_PUBLIC_URL}/v1/uploads/<ticket>`); `path` es la clave final. */
export type UploadTicketResponse = {
  upload_url: string;
  path: string;
  expires_at: string;
  max_bytes: number;
};

/** `PUT /v1/uploads/:ticket` (201). */
export type UploadCompletedResponse = { path: string };

/** Ticket opaco (base64url) en la URL de subida. */
export const uploadTicketParamsSchema = z.object({
  ticket: z
    .string({ error: "upload_invalid" })
    .min(16, { error: "upload_invalid" })
    .max(256, { error: "upload_invalid" })
    .regex(/^[A-Za-z0-9_-]+$/, { error: "upload_invalid" }),
});
export type UploadTicketParams = z.input<typeof uploadTicketParamsSchema>;
