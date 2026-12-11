import { createHash, timingSafeEqual } from "node:crypto";

import { API_ROUTE_PATTERNS } from "@cartela/shared";
import type { FastifyRequest } from "fastify";
import fp from "fastify-plugin";

import { DomainError } from "../../domain/errors";

/** Ruta del preflight que registra @fastify/cors en el contexto con prefijo `/v1/uploads`. */
const UPLOAD_PREFLIGHT_ROUTE = "/v1/uploads*";

function digest(value: string): Buffer {
  return createHash("sha256").update(value).digest();
}

/**
 * Toda ruta `/v1/*` exige `X-Internal-Key` salvo la subida con ticket (`PUT` y su preflight
 * CORS). Las rutas sin coincidencia bajo `/v1/` también la exigen (no se revela qué existe).
 */
function requiresInternalKey(request: FastifyRequest): boolean {
  const route = request.routeOptions.url;
  const path = request.url.split("?", 1)[0] ?? "";
  if (request.method === "PUT" && route === API_ROUTE_PATTERNS.upload) return false;
  if (request.method === "OPTIONS" && route === UPLOAD_PREFLIGHT_ROUTE && path.startsWith("/v1/uploads/")) return false;
  return path === "/v1" || path.startsWith("/v1/");
}

/** Comparación en tiempo constante (sobre los SHA-256, que tienen la misma longitud). */
export const internalKeyPlugin = fp<{ secret: string }>(
  async (app, options) => {
    const expected = digest(options.secret);
    app.decorateRequest("hasInternalKey", false);

    app.addHook("onRequest", async (request) => {
      const header = request.headers["x-internal-key"];
      request.hasInternalKey = typeof header === "string" && timingSafeEqual(digest(header), expected);
      if (!request.hasInternalKey && requiresInternalKey(request)) {
        throw new DomainError("forbidden_client", "Falta la clave interna o no es válida.");
      }
    });
  },
  { name: "internal-key" },
);
