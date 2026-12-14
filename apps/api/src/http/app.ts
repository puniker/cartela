import Fastify, { type FastifyBaseLogger, type FastifyInstance, type FastifySerializerCompiler } from "fastify";
import { serializerCompiler, validatorCompiler } from "fastify-type-provider-zod";

import type { FileStorage } from "../application/ports";
import type { UseCases } from "../application/use-cases";
import type { AppConfig } from "../config";
import { authGuardsPlugin } from "./plugins/auth-guards";
import { clientIpPlugin } from "./plugins/client-ip";
import { docsPlugin } from "./plugins/docs";
import { errorHandlerPlugin } from "./plugins/error-handler";
import { internalKeyPlugin } from "./plugins/internal-key";
import { DEFAULT_RATE_LIMITS, securityPlugin, type RateLimits } from "./plugins/security";
import { registerAuthRoutes } from "./routes/auth";
import { registerBusinessRoutes } from "./routes/businesses";
import { registerCatalogRoutes } from "./routes/catalog";
import { registerFileRoutes } from "./routes/files";
import { registerHealthRoutes } from "./routes/health";
import { registerMenuRoutes } from "./routes/menu";
import { registerMenuImportRoutes } from "./routes/menu-import";
import { registerPublicRoutes } from "./routes/public";
import { registerQrRoutes } from "./routes/qr";
import { registerUploadRoutes } from "./routes/uploads";
import { registerVisitRoutes } from "./routes/visits";
import "./types";

/** Límite del cuerpo JSON (las subidas tienen el suyo propio). */
const JSON_BODY_LIMIT = 1024 * 1024;

/** Los esquemas de respuesta solo documentan: se serializa tal cual, sin validar. */
const plainJsonSerializerCompiler: FastifySerializerCompiler<unknown> = () => (data) => JSON.stringify(data);

export type BuildAppOptions = {
  config: Pick<AppConfig, "internalSecret" | "corsOrigins" | "trustProxy" | "docs">;
  useCases: UseCases;
  files: FileStorage;
  logger: FastifyBaseLogger;
  rateLimits?: Partial<RateLimits>;
  /**
   * Valida cada respuesta contra su esquema zod (los tests lo activan para que el OpenAPI no
   * se desincronice). En la app real no: un desajuste sería un 500 en vez de la respuesta.
   */
  validateResponses?: boolean;
};

/**
 * Compone la API HTTP. Orden de los hooks `onRequest`: internal key → IP del visitante →
 * rate limit (por ruta) → autenticación (`preValidation`) → validación zod → tenant
 * (`preHandler`) → handler.
 */
export async function buildApp(options: BuildAppOptions): Promise<FastifyInstance> {
  const rateLimits: RateLimits = { ...DEFAULT_RATE_LIMITS, ...options.rateLimits };

  const { trustProxy } = options.config;
  const app = Fastify({
    loggerInstance: options.logger,
    // Nº de saltos: se confía en los `n` proxies más cercanos (misma semántica que proxy-addr).
    trustProxy: typeof trustProxy === "number" ? (_address: string, hop: number) => hop < trustProxy : trustProxy,
    bodyLimit: JSON_BODY_LIMIT,
  });

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(options.validateResponses ? serializerCompiler : plainJsonSerializerCompiler);

  await app.register(errorHandlerPlugin);
  await app.register(internalKeyPlugin, { secret: options.config.internalSecret });
  await app.register(clientIpPlugin);
  await app.register(securityPlugin, { rateLimits });
  await app.register(authGuardsPlugin, { useCases: options.useCases });
  if (options.config.docs.enabled) await app.register(docsPlugin, { credentials: options.config.docs.credentials });

  registerHealthRoutes(app, options.useCases);
  registerFileRoutes(app, options.files);
  registerCatalogRoutes(app, options.useCases);
  registerPublicRoutes(app, options.useCases);
  registerAuthRoutes(app, options.useCases, rateLimits);
  registerBusinessRoutes(app, options.useCases);
  registerMenuRoutes(app, options.useCases);
  await registerMenuImportRoutes(app, options.useCases, rateLimits);
  registerQrRoutes(app, options.useCases);
  registerVisitRoutes(app, options.useCases, rateLimits);
  await registerUploadRoutes(app, options.useCases, { corsOrigins: options.config.corsOrigins, limits: rateLimits });

  return app;
}
