import { createHash, timingSafeEqual } from "node:crypto";

import type { ErrorCode } from "@cartela/shared/errors";
// eslint-disable-next-line @typescript-eslint/no-restricted-imports -- Route Handler (solo servidor): el esquema compartido es el contrato del webhook y zod no llega al navegador.
import { menuRevalidationRequestSchema } from "@cartela/shared/schemas";

import { getApiEnv } from "@/lib/env";
import { revalidateMenusFromRouteHandler } from "@/lib/menu/revalidate";

/*
 * Webhook de revalidación de la carta pública (`WEB_WEBHOOK_PATHS.menuRevalidation` de
 * @cartela/shared). Lo llama la API cuando la carta cambia fuera de una server action: el
 * reinicio diario de agotados a las 06:00 (spec rediseno-v4 §4, decisión B1).
 *
 * - `X-Internal-Key` = `API_INTERNAL_SECRET` (el mismo secreto que la web usa con la API), en
 *   tiempo constante → si no, 401. Sin sesión: el proxy no protege `/api/*`.
 * - Cuerpo `{ business_ids: uuid[] }` (1–100), `menuRevalidationRequestSchema` → si no, 400.
 * - Revalida `menu:<id>` de cada negocio y responde 204. Cualquier otra respuesta la reintenta la API.
 */

function digest(value: string): Buffer {
  return createHash("sha256").update(value).digest();
}

/** Comparación en tiempo constante (sobre los SHA-256, de la misma longitud), como la API. */
function isInternalKey(header: string | null, secret: string): boolean {
  return header !== null && timingSafeEqual(digest(header), digest(secret));
}

const NO_STORE = { "Cache-Control": "no-store" } as const;

function errorResponse(status: number, code: ErrorCode, message: string): Response {
  return Response.json({ error: { code, message } }, { status, headers: NO_STORE });
}

export async function POST(request: Request): Promise<Response> {
  const env = getApiEnv();
  // Sin secreto configurado nadie puede autenticarse (y no se revela por qué).
  if (!env || !isInternalKey(request.headers.get("x-internal-key"), env.internalSecret)) {
    return errorResponse(401, "forbidden_client", "Falta la clave interna o no es válida.");
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse(400, "validation_failed", "El cuerpo no es JSON válido.");
  }

  const parsed = menuRevalidationRequestSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(400, "validation_failed", "Hace falta business_ids: entre 1 y 100 UUID.");
  }

  revalidateMenusFromRouteHandler(parsed.data.business_ids);
  return new Response(null, { status: 204, headers: NO_STORE });
}
