/**
 * Acceso centralizado a variables de entorno.
 *
 * - Nunca lanza en build: si faltan las variables de la API, `getApiEnv()` devuelve `null`
 *   y cada llamador decide (las páginas dinámicas muestran error, el login avisa de que la
 *   aplicación no está configurada, el proxy no depende de ellas).
 * - `API_URL` y `API_INTERNAL_SECRET` son SOLO de servidor: al no llevar `NEXT_PUBLIC_`,
 *   Next no las incluye nunca en el bundle del navegador.
 */

export type ApiEnv = {
  /** URL de la API vista desde Next (server-to-server), sin barra final. */
  url: string;
  /** Secreto compartido que la API exige en `X-Internal-Key`. */
  internalSecret: string;
};

function trimSlashes(value: string): string {
  return value.trim().replace(/\/+$/, "");
}

export function getApiEnv(): ApiEnv | null {
  const url = process.env.API_URL;
  const internalSecret = process.env.API_INTERNAL_SECRET;
  if (!url || !internalSecret) return null;
  return { url: trimSlashes(url), internalSecret };
}

/**
 * URL pública de la API (imágenes en `/files/*` y subidas con ticket), sin barra final.
 * `null` si no está configurada. Se lee literalmente para que Next la sustituya también en
 * el bundle del navegador.
 */
export function getApiPublicUrl(): string | null {
  const url = process.env.NEXT_PUBLIC_API_PUBLIC_URL;
  return url ? trimSlashes(url) : null;
}

/** URL pública de la app sin barra final (QR, enlaces de la carta). */
export function getSiteUrl(): string {
  const raw =
    process.env.NEXT_PUBLIC_SITE_URL ??
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000");
  return trimSlashes(raw);
}
