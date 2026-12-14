import { loadConfig } from "./config";
import { createContainer } from "./container";
import { buildApp } from "./http/app";
import { createDailyResetJob } from "./jobs/daily-reset-job";
import { createLogger } from "./logger";

async function main(): Promise<void> {
  const config = loadConfig();
  const logger = createLogger(config);

  if (!config.resend) {
    logger.warn(
      {},
      config.nodeEnv === "production"
        ? "Sin RESEND_API_KEY: los emails (con sus enlaces) solo se escriben en el log"
        : "Emails en consola (sin RESEND_API_KEY)",
    );
  }

  const container = createContainer(config, logger);
  const app = await buildApp({
    config,
    useCases: container.useCases,
    files: container.context.files,
    logger,
  });

  const dailyReset = config.dailyResetJobEnabled
    ? createDailyResetJob({ useCases: container.useCases, logger })
    : null;

  let closing = false;
  const shutdown = async (signal: string) => {
    if (closing) return;
    closing = true;
    logger.info({ signal }, "Cerrando la API");
    try {
      await dailyReset?.stop();
      await app.close();
      await container.close();
      process.exit(0);
    } catch (error) {
      logger.error({ err: error }, "Error al cerrar la API");
      process.exit(1);
    }
  };
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
  process.on("SIGINT", () => void shutdown("SIGINT"));

  await app.listen({ host: config.host, port: config.port });
  dailyReset?.start();
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
