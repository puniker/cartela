import type { Permission } from "@cartela/shared";
import type { FastifyRequest } from "fastify";
import fp from "fastify-plugin";

import type { UseCases } from "../../application/use-cases";

function bearerToken(request: FastifyRequest): string | null {
  const header = request.headers.authorization;
  if (typeof header !== "string") return null;
  const match = /^Bearer\s+(\S+)$/i.exec(header.trim());
  return match?.[1] ?? null;
}

/**
 * Guards reutilizables:
 * - `app.authenticate` (`preValidation`): Bearer → `request.auth`; si no, `not_authenticated`.
 * - `app.requireBusiness(permission)` (`preHandler`, tras validar `:businessId`): carga la
 *   membresía, aplica la política y deja `request.tenant`. No miembro → `not_member` (404);
 *   miembro sin permiso → `not_owner` (403).
 */
export const authGuardsPlugin = fp<{ useCases: UseCases }>(
  async (app, { useCases }) => {
    app.decorateRequest("auth", null);
    app.decorateRequest("tenant", null);

    app.decorate("authenticate", async (request: FastifyRequest) => {
      request.auth = await useCases.auth.authenticateSession(bearerToken(request));
    });

    app.decorate("requireBusiness", (permission: Permission) => async (request: FastifyRequest) => {
      if (!request.auth) throw new Error("requireBusiness necesita app.authenticate antes");
      const { businessId } = request.params as { businessId?: unknown };
      if (typeof businessId !== "string") throw new Error("requireBusiness necesita el parámetro :businessId");
      request.tenant = await useCases.businesses.resolveTenant(request.auth.userId, businessId, permission);
    });
  },
  { name: "auth-guards" },
);
