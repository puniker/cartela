import type { MemberRole } from "@cartela/shared";

import type {
  AiMenuReader,
  Clock,
  EmailSender,
  FileStorage,
  IdGenerator,
  Logger,
  OAuthProvider,
  PasswordHasher,
  PublicMenuCache,
  TokenGenerator,
  UnitOfWork,
} from "./ports";

export type AppSettings = {
  /** Origen de la web, para los enlaces de email y el `redirect_uri` de Google. */
  webBaseUrl: string;
  /** URL pública de la API, para `upload_url`. */
  apiPublicUrl: string;
  sessionTtlDays: number;
};

/** Dependencias de los casos de uso (las compone `container.ts`). */
export type AppContext = {
  uow: UnitOfWork;
  clock: Clock;
  ids: IdGenerator;
  tokens: TokenGenerator;
  passwords: PasswordHasher;
  /** En la app, `BackgroundEmailSender`: `send` no espera la entrega (se llama tras el commit). */
  emails: EmailSender;
  files: FileStorage;
  oauth: OAuthProvider;
  /** Revalidación de la carta pública en la web (webhook). */
  publicMenuCache: PublicMenuCache;
  /** Lectura de la carta desde fotos con IA (importar desde foto). */
  ai: AiMenuReader;
  logger: Logger;
  settings: AppSettings;
};

/** Negocio sobre el que actúa la petición, con la membresía ya comprobada. */
export type TenantContext = { businessId: string; userId: string; role: MemberRole };

/** Datos de la petición que se guardan con la sesión. */
export type RequestMeta = { userAgent: string | null; ip: string | null };

export type AuthContext = { userId: string; sessionId: string };
