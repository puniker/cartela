import type { FastifyRequest } from "fastify";

import type { AuthContext, RequestMeta, TenantContext } from "../application/context";

/** Sesión de la petición; la garantiza `app.authenticate` (si falta, es un error de programación). */
export function authOf(request: FastifyRequest): AuthContext {
  if (!request.auth) throw new Error("Ruta sin app.authenticate");
  return request.auth;
}

/** Negocio de la petición; lo garantiza `app.requireBusiness(permission)`. */
export function tenantOf(request: FastifyRequest): TenantContext {
  if (!request.tenant) throw new Error("Ruta sin app.requireBusiness");
  return request.tenant;
}

export function requestMeta(request: FastifyRequest): RequestMeta {
  const userAgent = request.headers["user-agent"];
  return { userAgent: typeof userAgent === "string" ? userAgent : null, ip: request.clientIp };
}
