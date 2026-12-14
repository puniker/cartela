"use client";

import { useEffect } from "react";

import { MENU_VISIT_ENDPOINT, QR_URL_HASH, buildVisitPayload, shouldCountVisit } from "@/lib/visits/beacon";

/*
 * Contador de aperturas de la carta pública (specs/visitas/spec.md §3 y §4). Solo se monta en
 * `/c/[slug]/[lang]` (no en `PublicMenu`, que también pinta la vista previa del panel). No pinta
 * nada, no usa cookies ni storage y no cambia el render del servidor: la carta sigue cacheada.
 *
 * - Lee `#qr` (la URL del QR) y lo quita de la barra de direcciones.
 * - Una sola vez por documento (flag de módulo), sin recargas, atrás/adelante, iframes ni
 *   navegación dentro de la misma carta (`lib/visits/beacon.ts`).
 * - Envía después de `load`, cuando el navegador está libre, con `sendBeacon` (o `fetch` con
 *   `keepalive`). El route handler descarta las del propio local (cookie de sesión) y los bots.
 */

let counted = false;

function send(body: string): void {
  try {
    if (navigator.sendBeacon?.(MENU_VISIT_ENDPOINT, new Blob([body], { type: "application/json" }))) return;
  } catch {
    // Sin sendBeacon (o lo rechaza): fetch.
  }
  fetch(MENU_VISIT_ENDPOINT, {
    method: "POST",
    body,
    headers: { "Content-Type": "application/json" },
    keepalive: true,
  }).catch(() => {});
}

function whenIdle(task: () => void): void {
  const run = () => {
    if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(task, { timeout: 3000 });
    else window.setTimeout(task, 1);
  };
  if (document.readyState === "complete") run();
  else window.addEventListener("load", run, { once: true });
}

export function MenuVisitBeacon({ slug }: { slug: string }) {
  useEffect(() => {
    const { hash, pathname, search } = window.location;
    // El enlace que se comparta desde aquí ya no lleva `#qr`.
    if (hash === QR_URL_HASH) window.history.replaceState(null, "", pathname + search);
    if (counted) return;
    counted = true;

    const navigation = performance.getEntriesByType?.("navigation")[0] as PerformanceNavigationTiming | undefined;
    const count = shouldCountVisit({
      slug,
      origin: window.location.origin,
      referrer: document.referrer,
      navigationType: navigation?.type,
      isTopWindow: window.top === window,
    });
    if (!count) return;
    const body = JSON.stringify(buildVisitPayload(slug, hash, navigator.language));
    whenIdle(() => send(body));
  }, [slug]);

  return null;
}
