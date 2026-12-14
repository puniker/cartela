import { getSiteUrl } from "@/lib/env";
import { QR_URL_HASH } from "@/lib/visits/beacon";

/*
 * URLs de la carta: la pública (la que se ve, se copia y se comparte) y la que codifica el QR.
 * El dibujo del QR (diseño, SVG, PNG, PDF y plantillas) está en `@/lib/qr-design/*`.
 */

/**
 * URL pública de la carta (`…/c/<slug>`): la que se muestra, se copia y abre «Ver carta».
 * Determinista a partir del slug actual: si el slug cambia, el antiguo sigue funcionando por
 * redirección.
 */
export function getMenuPublicUrl(slug: string): string {
  return `${getSiteUrl()}/c/${encodeURIComponent(slug)}`;
}

/**
 * URL que codifica el QR: la pública con `#qr` (`…/c/<slug>#qr`), para contar las visitas que
 * llegan escaneando (specs/visitas §3). El fragmento no llega al servidor, el navegador lo
 * conserva en las redirecciones y la carta lo quita de la barra de direcciones. Solo para el
 * contenido del código: el texto impreso y los enlaces usan `getMenuPublicUrl`.
 */
export function getMenuQrUrl(slug: string): string {
  return `${getMenuPublicUrl(slug)}${QR_URL_HASH}`;
}

/** URL corta y legible para imprimir: sin protocolo ni barra final. */
export function shortMenuUrl(url: string): string {
  return url.replace(/^https?:\/\//, "").replace(/\/+$/, "");
}
