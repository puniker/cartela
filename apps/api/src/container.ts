import type { AppContext } from "./application/context";
import type { Logger } from "./application/ports";
import { BackgroundEmailSender } from "./application/services/background-email-sender";
import { createUseCases, type UseCases } from "./application/use-cases";
import type { AppConfig } from "./config";
import { Argon2PasswordHasher } from "./infrastructure/crypto/argon2-password-hasher";
import { RandomTokenGenerator } from "./infrastructure/crypto/random-token-generator";
import { DisabledAiMenuReader, HttpAiMenuReader } from "./infrastructure/ai/http-ai-menu-reader";
import { ConsoleEmailSender } from "./infrastructure/email/console-email-sender";
import { ResendEmailSender } from "./infrastructure/email/resend-email-sender";
import { DisabledOAuthProvider, GoogleOAuthProvider } from "./infrastructure/oauth/google-oauth-provider";
import { openDatabase, type SqliteConnection } from "./infrastructure/sqlite/database";
import { SqliteUnitOfWork } from "./infrastructure/sqlite/unit-of-work";
import { LocalDiskFileStorage } from "./infrastructure/storage/local-disk-file-storage";
import { SystemClock, UuidGenerator } from "./infrastructure/system/system";
import { WebhookPublicMenuCache } from "./infrastructure/web/webhook-public-menu-cache";

export type ContainerOverrides = Partial<
  Pick<AppContext, "clock" | "ids" | "tokens" | "passwords" | "emails" | "files" | "oauth" | "publicMenuCache" | "ai">
> & {
  /** Conexión ya abierta (tests). */
  connection?: SqliteConnection;
};

export type Container = {
  context: AppContext;
  useCases: UseCases;
  connection: SqliteConnection;
  close(): Promise<void>;
};

/** Composición de dependencias (adaptadores reales salvo lo que se sobrescriba en tests). */
export function createContainer(config: AppConfig, logger: Logger, overrides: ContainerOverrides = {}): Container {
  const connection = overrides.connection ?? openDatabase(config.databasePath);
  const clock = overrides.clock ?? new SystemClock();
  const emails = new BackgroundEmailSender(
    overrides.emails ??
      (config.resend
        ? new ResendEmailSender(config.resend.apiKey, config.resend.from)
        : new ConsoleEmailSender(logger, config.emailOutboxDir)),
    logger,
  );

  const context: AppContext = {
    uow: new SqliteUnitOfWork(connection.db),
    clock,
    ids: overrides.ids ?? new UuidGenerator(),
    tokens: overrides.tokens ?? new RandomTokenGenerator(),
    passwords: overrides.passwords ?? new Argon2PasswordHasher(),
    emails,
    files: overrides.files ?? new LocalDiskFileStorage(config.storageDir),
    oauth: overrides.oauth ?? (config.google ? new GoogleOAuthProvider(config.google, clock) : new DisabledOAuthProvider()),
    publicMenuCache:
      overrides.publicMenuCache ??
      new WebhookPublicMenuCache({ url: config.webRevalidateUrl, internalSecret: config.internalSecret }),
    ai: overrides.ai ?? (config.ai ? new HttpAiMenuReader(config.ai) : new DisabledAiMenuReader()),
    logger,
    settings: {
      webBaseUrl: config.webBaseUrl,
      apiPublicUrl: config.apiPublicUrl,
      sessionTtlDays: config.sessionTtlDays,
    },
  };

  return {
    context,
    useCases: createUseCases(context),
    connection,
    async close() {
      await emails.drain();
      await connection.close();
    },
  };
}
