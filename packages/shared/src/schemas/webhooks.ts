import { z } from "zod";

import { uuidSchema } from "./common";

/** Máximo de negocios por llamada al webhook de revalidación (la API trocea si hay más). */
export const MENU_REVALIDATION_MAX_IDS = 100;

/**
 * Cuerpo de `POST {web}/api/revalidate` (`WEB_WEBHOOK_PATHS.menuRevalidation`), que llama la API
 * cuando la carta pública cambia fuera de una server action (reinicio diario de agotados). La web
 * revalida `menu:<business_id>` de cada id y responde 2xx; cualquier otra respuesta se reintenta.
 */
export const menuRevalidationRequestSchema = z.object({
  business_ids: z
    .array(uuidSchema("validation_failed"), { error: "validation_failed" })
    .min(1, { error: "validation_failed" })
    .max(MENU_REVALIDATION_MAX_IDS, { error: "validation_failed" }),
});
export type MenuRevalidationRequest = z.input<typeof menuRevalidationRequestSchema>;
