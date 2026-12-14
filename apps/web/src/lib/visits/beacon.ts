import { normalizeDeviceLanguage, type VisitSource } from "@cartela/shared/visits";

/*
 * Reglas del contador de visitas de la carta pública (specs/visitas/spec.md §3). Módulo puro y
 * sin zod: lo usa el componente cliente `MenuVisitBeacon` (cada byte cuenta en la carta) y sus
 * tests. El envío y el route handler están en `app/c/[slug]/[lang]/_components/` y
 * `app/api/visitas/route.ts`.
 */

/** Fragmento que lleva la URL codificada en el QR (`…/c/<slug>#qr`): la visita llega del QR. */
export const QR_URL_HASH = "#qr";

/** Route handler de la web que recibe el aviso de visita. */
export const MENU_VISIT_ENDPOINT = "/api/visitas";

export type VisitPayload = { slug: string; source: VisitSource; device_language: string | null };

export type VisitContext = {
  /** Slug canónico de la carta que se está viendo. */
  slug: string;
  /** `location.origin`. */
  origin: string;
  /** `document.referrer` ("" si no hay). */
  referrer: string;
  /** `performance.getEntriesByType("navigation")[0]?.type` (`navigate`, `reload`, `back_forward`, `prerender`). */
  navigationType: string | undefined;
  /** `window.top === window`: falso dentro de un iframe (vista previa del panel). */
  isTopWindow: boolean;
};

/**
 * ¿Viene de otra página de la misma carta (cambio de idioma, `/c/<slug>` → `/c/<slug>/<lang>`)?
 * Solo cuenta el mismo origen y el mismo slug: llegar desde la carta de otro local sí suma.
 */
function isSameMenuReferrer(referrer: string, origin: string, slug: string): boolean {
  if (!referrer) return false;
  let url: URL;
  try {
    url = new URL(referrer);
  } catch {
    return false;
  }
  if (url.origin !== origin) return false;
  const prefix = `/c/${slug}`;
  return url.pathname === prefix || url.pathname.startsWith(`${prefix}/`);
}

/** ¿Hay que contar esta carga de la carta? (recargas, atrás/adelante, iframes y navegación interna, no). */
export function shouldCountVisit(context: VisitContext): boolean {
  if (!context.isTopWindow) return false;
  if (context.navigationType === "reload" || context.navigationType === "back_forward") return false;
  return !isSameMenuReferrer(context.referrer, context.origin, context.slug);
}

/** `#qr` (y solo eso) → `qr`; cualquier otra cosa → `link`. */
export function visitSourceFromHash(hash: string): VisitSource {
  return hash === QR_URL_HASH ? "qr" : "link";
}

/** Cuerpo del aviso: el slug, el origen y el idioma principal del móvil (`en-GB` → `en`). */
export function buildVisitPayload(slug: string, hash: string, language: string | undefined): VisitPayload {
  return { slug, source: visitSourceFromHash(hash), device_language: normalizeDeviceLanguage(language) };
}
