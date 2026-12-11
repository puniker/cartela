import { createHash, timingSafeEqual } from "node:crypto";

import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import type { ApiErrorBody } from "@cartela/shared";
import type { FastifyReply, FastifyRequest } from "fastify";
import fp from "fastify-plugin";

import type { AppConfig } from "../../config";
import { OPENAPI_DEFINITION, transformDocument, transformRoute } from "../openapi/document";

/** UI en `/docs` y documento en `/docs/json` (y `/docs/yaml`). */
export const DOCS_PREFIX = "/docs";

/**
 * CSP propia de las páginas de la UI (la global de la API es `default-src 'none'`). Como
 * `staticCSP: true` de @fastify/swagger-ui pero sin `upgrade-insecure-requests` (rompería
 * `http://` en local o en la LAN) ni el validador externo, y con estilos inline (los usa
 * swagger-ui para resaltar el JSON; los scripts siguen siendo solo `'self'`).
 */
const DOCS_CSP = {
  "default-src": ["'self'"],
  "base-uri": ["'self'"],
  "connect-src": ["'self'"],
  "font-src": ["'self'", "data:"],
  "form-action": ["'self'"],
  "frame-ancestors": ["'none'"],
  "img-src": ["'self'", "data:"],
  "object-src": ["'none'"],
  "script-src": ["'self'"],
  "script-src-attr": ["'none'"],
  "style-src": ["'self'", "'unsafe-inline'"],
};

const UNAUTHORIZED: ApiErrorBody = {
  error: { code: "not_authenticated", message: "La documentación requiere usuario y contraseña." },
};

function digest(value: string): Buffer {
  return createHash("sha256").update(value).digest();
}

function basicCredentials(request: FastifyRequest): { user: string; password: string } | null {
  const match = /^Basic\s+([A-Za-z0-9+/=]+)$/i.exec(request.headers.authorization?.trim() ?? "");
  if (!match?.[1]) return null;
  const decoded = Buffer.from(match[1], "base64").toString("utf8");
  const separator = decoded.indexOf(":");
  if (separator < 0) return null;
  return { user: decoded.slice(0, separator), password: decoded.slice(separator + 1) };
}

/** HTTP Basic con comparación en tiempo constante (sobre los SHA-256, de igual longitud). */
function basicAuth(expected: { user: string; password: string }) {
  const expectedUser = digest(expected.user);
  const expectedPassword = digest(expected.password);

  return async (request: FastifyRequest, reply: FastifyReply) => {
    const given = basicCredentials(request) ?? { user: "", password: "" };
    const userOk = timingSafeEqual(digest(given.user), expectedUser);
    const passwordOk = timingSafeEqual(digest(given.password), expectedPassword);
    if (userOk && passwordOk) return;
    return reply
      .code(401)
      .header("www-authenticate", 'Basic realm="Cartela API docs", charset="UTF-8"')
      .header("cache-control", "no-store")
      .send(UNAUTHORIZED);
  };
}

/**
 * Documentación OpenAPI generada desde los esquemas zod de las rutas. Se registra ANTES
 * que las rutas (`@fastify/swagger` las recoge con `onRoute`). Fuera de `/v1`, así que no
 * pide `X-Internal-Key`; usa el rate limit general.
 */
export const docsPlugin = fp<{ credentials: AppConfig["docs"]["credentials"] }>(
  async (app, { credentials }) => {
    await app.register(swagger, {
      openapi: OPENAPI_DEFINITION,
      transform: transformRoute,
      transformObject: transformDocument,
    });

    await app.register(swaggerUi, {
      routePrefix: DOCS_PREFIX,
      staticCSP: DOCS_CSP,
      uiConfig: { docExpansion: "list", deepLinking: true, validatorUrl: null },
      theme: { title: "Cartela API" },
      ...(credentials ? { uiHooks: { onRequest: basicAuth(credentials) } } : {}),
    });
  },
  { name: "docs" },
);
