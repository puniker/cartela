import type { NextConfig } from "next";

/**
 * Origen de las imágenes públicas (`/files/*` de la API) para next/image.
 * Si la variable no existe (p. ej. en CI sin entorno) se usa la API local de desarrollo.
 */
const DEFAULT_API_PUBLIC_URL = "http://localhost:4000";

const apiFilesPattern = (() => {
  let url: URL;
  try {
    url = new URL(process.env.NEXT_PUBLIC_API_PUBLIC_URL || DEFAULT_API_PUBLIC_URL);
  } catch {
    url = new URL(DEFAULT_API_PUBLIC_URL);
  }
  const protocol = url.protocol === "http:" ? "http" : "https";
  return {
    protocol,
    hostname: url.hostname,
    port: url.port,
    // Respeta un posible prefijo de ruta (p. ej. https://nas.ejemplo.es/api/files/...).
    pathname: `${url.pathname.replace(/\/+$/, "")}/files/**`,
    search: "",
  } as const;
})();

/**
 * next/image no optimiza imágenes de IPs locales salvo que se permita expresamente. Solo se
 * activa cuando la API configurada es local (desarrollo o una red privada): en Vercel la
 * API tiene un dominio público y esto queda desactivado.
 */
const apiIsLocal = /^(localhost|127\.\d+\.\d+\.\d+|\[?::1\]?|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+|[a-z0-9-]+\.local)$/i.test(
  apiFilesPattern.hostname,
);

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=()",
  },
];

/**
 * Vista previa de Diseño (`/vista-previa`): la única ruta que se puede incrustar, y solo en un
 * iframe del mismo origen (el panel). Va después de la regla global: si dos reglas fijan la
 * misma cabecera, gana la última (docs de Next 16, next.config.js `headers`).
 */
const previewFrameHeaders = [
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
];

const nextConfig: NextConfig = {
  cacheComponents: true,
  // Paquete interno del monorepo que exporta TypeScript fuente (sin build propio).
  transpilePackages: ["@cartela/shared"],
  // Desactivado a propósito: con Partial Prefetching la carta pública se sirve
  // con el shell en streaming y `permanentRedirect`/`notFound` responden 200
  // ("soft"). El contrato exige 308 real para slugs antiguos y 404 real.
  // Ver informe de fase 1.
  partialPrefetching: false,
  experimental: {
    // «Importar desde foto»: la server action recibe hasta 6 fotos ya reducidas en el navegador
    // (~4 MB en total; el límite de cuerpo de Vercel es ~4,5 MB). El defecto es 1 MB.
    serverActions: { bodySizeLimit: "5mb" },
  },
  images: {
    remotePatterns: [apiFilesPattern],
    dangerouslyAllowLocalIP: apiIsLocal,
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      { source: "/vista-previa", headers: previewFrameHeaders },
      { source: "/vista-previa/:path*", headers: previewFrameHeaders },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
