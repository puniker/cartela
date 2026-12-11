import { isIP } from "node:net";

import fp from "fastify-plugin";

/**
 * IP del visitante para el rate limit (plan §2.5): la cabecera `X-Client-IP` solo cuenta si
 * la petición trae una internal key válida (la pone Next); si no, `request.ip` (que respeta
 * `TRUST_PROXY`). Depende de `internal-key`.
 */
export const clientIpPlugin = fp(
  async (app) => {
    app.decorateRequest("clientIp", "");
    app.addHook("onRequest", async (request) => {
      const header = request.headers["x-client-ip"];
      const forwarded = typeof header === "string" ? header.trim() : "";
      request.clientIp = request.hasInternalKey && isIP(forwarded) !== 0 ? forwarded : request.ip;
    });
  },
  { name: "client-ip", dependencies: ["internal-key"] },
);
