import { pino, stdSerializers, type Logger } from "pino";

import type { AppConfig } from "./config";

/** El ticket de subida va en la URL: no se escribe en los logs. */
function redactUrl(url: string | undefined): string | undefined {
  return url?.replace(/^\/v1\/uploads\/[^/?#]+/, "/v1/uploads/[redacted]");
}

/**
 * Logger de la API (pino). Nunca se registran cabeceras, contraseñas ni tokens: el
 * serializador de peticiones solo incluye método, URL (sin ticket) e IP.
 */
export function createLogger(config: Pick<AppConfig, "logLevel">): Logger {
  return pino({
    level: config.logLevel,
    redact: {
      paths: [
        "req.headers.authorization",
        'req.headers["x-internal-key"]',
        "req.headers.cookie",
        "*.password",
        "*.token",
      ],
      censor: "[redacted]",
    },
    serializers: {
      req: (request: { method?: string; url?: string; ip?: string }) => ({
        method: request.method,
        url: redactUrl(request.url),
        ip: request.ip,
      }),
      res: (reply: { statusCode?: number }) => ({ statusCode: reply.statusCode }),
      err: stdSerializers.err,
    },
  });
}
