import type { Permission } from "@cartela/shared";

import type { AuthContext, TenantContext } from "../application/context";

declare module "fastify" {
  interface FastifyRequest {
    /** La petición trae una `X-Internal-Key` válida (viene de Next). */
    hasInternalKey: boolean;
    /** IP para el rate limit: `X-Client-IP` solo si la internal key es válida; si no, `request.ip`. */
    clientIp: string;
    /** Sesión validada por `app.authenticate`. */
    auth: AuthContext | null;
    /** Negocio resuelto por `app.requireBusiness(permission)`. */
    tenant: TenantContext | null;
  }

  interface FastifyInstance {
    authenticate(request: FastifyRequest, reply: FastifyReply): Promise<void>;
    requireBusiness(permission: Permission): (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
  }
}

export {};
