import { getSiteUrl } from "@/lib/env";

/*
 * URL de la carta que codifica el QR. El dibujo del QR (diseño, SVG, PNG, PDF y plantillas)
 * está en `@/lib/qr-design/*`.
 */

/**
 * URL pública de la carta (la que codifica el QR). Determinista a partir del slug actual:
 * si el slug cambia, el QR del panel cambia y el antiguo sigue funcionando por redirección.
 */
export function getMenuPublicUrl(slug: string): string {
  return `${getSiteUrl()}/c/${encodeURIComponent(slug)}`;
}

/** URL corta y legible para imprimir: sin protocolo ni barra final. */
export function shortMenuUrl(url: string): string {
  return url.replace(/^https?:\/\//, "").replace(/\/+$/, "");
}
