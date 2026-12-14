import { apiRoutes } from "@cartela/shared/api-routes";
// eslint-disable-next-line @typescript-eslint/no-restricted-imports -- Route Handler (solo servidor): el esquema compartido es el contrato de la API y zod no llega al navegador.
import { recordMenuVisitSchema } from "@cartela/shared/schemas";

import { apiFetch } from "@/lib/api/server";
import { SESSION_COOKIE } from "@/lib/cookies";
import { normalizeRouteSlug } from "@/lib/public-menu/routing";

/*
 * Aviso de apertura de la carta pública (specs/visitas/spec.md §3 y §4). Lo envía
 * `MenuVisitBeacon` con `sendBeacon` y se reenvía a la API (`POST /v1/public/menus/:slug/visits`)
 * con `X-Internal-Key` y `X-Client-IP` (solo para el rate limit; la API no la guarda).
 *
 * Responde SIEMPRE 204, también cuando descarta (no da pistas). Descarta:
 * - peticiones con la cookie de sesión del panel (el dueño o su personal mirando su carta);
 * - user agents de robots y previsualizadores de enlaces;
 * - peticiones de otro sitio (`Sec-Fetch-Site`), cuerpos grandes o que no son el contrato.
 * Sin sesión: el proxy no protege `/api/*`.
 */

const BOT_USER_AGENT = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp/i;

/** El cuerpo real ocupa ~80 bytes. */
const MAX_BODY_BYTES = 1024;

/** La respuesta no espera más que esto a la API (el navegador no la lee). */
const API_TIMEOUT_MS = 3000;

const NO_CONTENT = () => new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });

function hasSessionCookie(request: Request): boolean {
  const header = request.headers.get("cookie");
  if (!header) return false;
  return header.split(";").some((part) => {
    const [name, ...value] = part.trim().split("=");
    return name === SESSION_COOKIE && value.join("=").length > 0;
  });
}

function isDiscarded(request: Request): boolean {
  if (hasSessionCookie(request)) return true;
  if (BOT_USER_AGENT.test(request.headers.get("user-agent") ?? "")) return true;
  // Los navegadores actuales la envían siempre; si falta (cliente antiguo), se acepta.
  const site = request.headers.get("sec-fetch-site");
  return site !== null && site !== "same-origin";
}

type Visit = { slug: string; body: { source: "qr" | "link"; device_language: string | null } };

async function readVisit(request: Request): Promise<Visit | null> {
  const text = await request.text();
  if (!text || text.length > MAX_BODY_BYTES) return null;
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return null;
  }
  if (!json || typeof json !== "object") return null;
  const { slug: rawSlug, ...rest } = json as Record<string, unknown>;
  const slug = typeof rawSlug === "string" ? normalizeRouteSlug(rawSlug) : null;
  const parsed = recordMenuVisitSchema.safeParse(rest);
  if (!slug || !parsed.success) return null;
  return { slug, body: parsed.data };
}

export async function POST(request: Request): Promise<Response> {
  if (isDiscarded(request)) return NO_CONTENT();
  try {
    const visit = await readVisit(request);
    if (visit) {
      // `apiFetch` añade `X-Internal-Key` y `X-Client-IP` (IP del visitante, `clientIpFrom` sobre
      // las cabeceras de esta petición): la API limita a 30/min por visitante, no por servidor.
      await apiFetch<void>(apiRoutes.publicMenuVisits(visit.slug), {
        method: "POST",
        body: visit.body,
        token: null,
        timeoutMs: API_TIMEOUT_MS,
      });
    }
  } catch {
    // 404 (carta oculta o inexistente), 429 (rate limit del visitante), red…: no se avisa al navegador. Los
    // 5xx ya los registra el cliente de la API.
  }
  return NO_CONTENT();
}
