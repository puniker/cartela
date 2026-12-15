import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import fp from "fastify-plugin";

import { DomainError } from "../../domain/errors";

export type RateLimitRule = { max: number; timeWindow: number };

/**
 * Límites por IP del visitante (`request.clientIp`) y por ruta, en memoria (una sola
 * instancia; si se escala, almacén compartido).
 */
export type RateLimits = {
  /** Cualquier ruta de la API sin regla propia. */
  default: RateLimitRule;
  /** Login, verificación, restablecer contraseña y callback de OAuth. */
  auth: RateLimitRule;
  /** Rutas que envían emails: registro, reenvío y solicitud de restablecimiento. */
  authEmail: RateLimitRule;
  /** Subidas de ficheros con ticket. */
  upload: RateLimitRule;
  /** Visitas de la carta pública (`POST /v1/public/menus/:slug/visits`). */
  visit: RateLimitRule;
  /** Propuesta de importación de la carta desde fotos (llama a un servicio de IA de pago). */
  importProposal: RateLimitRule;
};

const MINUTE_MS = 60 * 1000;

export const DEFAULT_RATE_LIMITS: RateLimits = {
  default: { max: 300, timeWindow: MINUTE_MS },
  auth: { max: 10, timeWindow: MINUTE_MS },
  authEmail: { max: 5, timeWindow: MINUTE_MS },
  upload: { max: 30, timeWindow: MINUTE_MS },
  visit: { max: 30, timeWindow: MINUTE_MS },
  importProposal: { max: 6, timeWindow: 10 * MINUTE_MS },
};

/**
 * Helmet (cabeceras de seguridad) y rate limit. CORP `cross-origin` para que las imágenes
 * de `/files/*` se puedan mostrar desde la web; CSP restrictiva (la API no sirve HTML).
 * Se registra DESPUÉS de `client-ip` para que la clave del rate limit sea la del visitante.
 */
export const securityPlugin = fp<{ rateLimits: RateLimits }>(
  async (app, { rateLimits }) => {
    await app.register(helmet, {
      crossOriginResourcePolicy: { policy: "cross-origin" },
      contentSecurityPolicy: {
        useDefaults: false,
        directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"], baseUri: ["'none'"], formAction: ["'none'"] },
      },
    });

    await app.register(rateLimit, {
      global: true,
      max: rateLimits.default.max,
      timeWindow: rateLimits.default.timeWindow,
      keyGenerator: (request) => request.clientIp || request.ip,
      errorResponseBuilder: () => new DomainError("rate_limited", "Demasiadas peticiones. Inténtalo más tarde."),
    });
  },
  { name: "security", dependencies: ["client-ip"] },
);
