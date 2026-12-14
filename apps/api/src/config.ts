import { WEB_WEBHOOK_PATHS } from "@cartela/shared";
import { z } from "zod";

/**
 * Variables de entorno (plan §9), validadas al arrancar: si falta algo o no es válido, la
 * API no arranca. Las variables vacías (`RESEND_API_KEY=`) cuentan como no definidas.
 */
const emptyToUndefined = (value: unknown) => (typeof value === "string" && value.trim() === "" ? undefined : value);

const optionalString = z.preprocess(emptyToUndefined, z.string().trim().optional());

const httpUrl = z
  .string()
  .trim()
  .url()
  .refine((value) => /^https?:\/\//.test(value), "Debe ser una URL http(s)")
  .transform((value) => value.replace(/\/+$/, ""));

/** `TRUST_PROXY`: `true`/`false`, nº de saltos o lista de IPs/CIDR separadas por comas. */
const trustProxySchema = z.preprocess(
  emptyToUndefined,
  z
    .string()
    .trim()
    .optional()
    .transform((value): boolean | number | string[] => {
      if (value === undefined || value === "false") return false;
      if (value === "true") return true;
      if (/^\d+$/.test(value)) return Number(value);
      return value
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);
    }),
);

const DOCS_PASSWORD_MIN_LENGTH = 12;

/** `DOCS_ENABLED` explícito o, si falta, activada salvo en producción. */
function docsEnabled(env: { NODE_ENV: string; DOCS_ENABLED?: "true" | "false" | undefined }): boolean {
  return env.DOCS_ENABLED === undefined ? env.NODE_ENV !== "production" : env.DOCS_ENABLED === "true";
}

const envSchema = z
  .object({
    NODE_ENV: z.preprocess(emptyToUndefined, z.enum(["development", "production", "test"]).default("development")),
    HOST: z.preprocess(emptyToUndefined, z.string().default("0.0.0.0")),
    PORT: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).max(65_535).default(4000)),
    LOG_LEVEL: z.preprocess(
      emptyToUndefined,
      z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
    ),
    DATABASE_PATH: z.string().trim().min(1),
    STORAGE_DIR: z.string().trim().min(1),
    API_PUBLIC_URL: httpUrl,
    WEB_BASE_URL: httpUrl,
    WEB_REVALIDATE_URL: z.preprocess(emptyToUndefined, httpUrl.optional()),
    DAILY_RESET_JOB_ENABLED: z.preprocess(emptyToUndefined, z.enum(["true", "false"]).default("true")),
    CORS_ORIGINS: optionalString,
    API_INTERNAL_SECRET: z.string().min(32, "API_INTERNAL_SECRET debe tener al menos 32 caracteres"),
    TRUST_PROXY: trustProxySchema,
    SESSION_TTL_DAYS: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).max(365).default(30)),
    RESEND_API_KEY: optionalString,
    EMAIL_FROM: optionalString,
    EMAIL_OUTBOX_DIR: optionalString,
    GOOGLE_CLIENT_ID: optionalString,
    GOOGLE_CLIENT_SECRET: optionalString,
    AI_BASE_URL: z.preprocess(emptyToUndefined, httpUrl.optional()),
    AI_API_KEY: optionalString,
    AI_MODEL: optionalString,
    DOCS_ENABLED: z.preprocess(emptyToUndefined, z.enum(["true", "false"]).optional()),
    DOCS_USER: optionalString,
    DOCS_PASSWORD: optionalString,
  })
  .superRefine((env, ctx) => {
    if (env.RESEND_API_KEY && !env.EMAIL_FROM) {
      ctx.addIssue({ code: "custom", path: ["EMAIL_FROM"], message: "EMAIL_FROM es obligatorio con RESEND_API_KEY" });
    }
    if (Boolean(env.GOOGLE_CLIENT_ID) !== Boolean(env.GOOGLE_CLIENT_SECRET)) {
      ctx.addIssue({
        code: "custom",
        path: ["GOOGLE_CLIENT_ID"],
        message: "GOOGLE_CLIENT_ID y GOOGLE_CLIENT_SECRET van juntos (o ninguno)",
      });
    }
    if (Boolean(env.DOCS_USER) !== Boolean(env.DOCS_PASSWORD)) {
      ctx.addIssue({ code: "custom", path: ["DOCS_USER"], message: "DOCS_USER y DOCS_PASSWORD van juntos (o ninguno)" });
    }
    if (env.DOCS_PASSWORD && env.DOCS_PASSWORD.length < DOCS_PASSWORD_MIN_LENGTH) {
      ctx.addIssue({
        code: "custom",
        path: ["DOCS_PASSWORD"],
        message: `DOCS_PASSWORD debe tener al menos ${DOCS_PASSWORD_MIN_LENGTH} caracteres`,
      });
    }
    if (docsEnabled(env) && env.NODE_ENV === "production" && !(env.DOCS_USER && env.DOCS_PASSWORD)) {
      ctx.addIssue({
        code: "custom",
        path: ["DOCS_ENABLED"],
        message: "En producción, DOCS_ENABLED=true exige DOCS_USER y DOCS_PASSWORD (HTTP Basic)",
      });
    }
  });

export type AppConfig = {
  nodeEnv: "development" | "production" | "test";
  host: string;
  port: number;
  logLevel: "fatal" | "error" | "warn" | "info" | "debug" | "trace" | "silent";
  databasePath: string;
  storageDir: string;
  apiPublicUrl: string;
  webBaseUrl: string;
  /** Webhook de la web para revalidar la carta pública (`${webBaseUrl}/api/revalidate` por defecto). */
  webRevalidateUrl: string;
  /** Tarea programada del reinicio diario de agotados (desactivable, p. ej. con varias instancias). */
  dailyResetJobEnabled: boolean;
  /** Orígenes permitidos en `PUT /v1/uploads/:ticket` (por defecto el de `WEB_BASE_URL`). */
  corsOrigins: string[];
  internalSecret: string;
  trustProxy: boolean | number | string[];
  sessionTtlDays: number;
  resend: { apiKey: string; from: string } | null;
  emailOutboxDir: string | null;
  google: { clientId: string; clientSecret: string } | null;
  /** IA para importar la carta desde fotos; `null` si falta alguna de las tres variables. */
  ai: { baseUrl: string; apiKey: string; model: string } | null;
  /** OpenAPI en `/docs`; con `credentials`, protegida con HTTP Basic (obligatorio en producción). */
  docs: { enabled: boolean; credentials: { user: string; password: string } | null };
};

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const parsed = envSchema.safeParse(env);
  if (!parsed.success) {
    const details = parsed.error.issues.map((issue) => `- ${issue.path.join(".")}: ${issue.message}`).join("\n");
    throw new Error(`Configuración no válida:\n${details}`);
  }
  const e = parsed.data;

  const corsOrigins = (e.CORS_ORIGINS ?? new URL(e.WEB_BASE_URL).origin)
    .split(",")
    .map((origin) => origin.trim().replace(/\/+$/, ""))
    .filter(Boolean);

  return {
    nodeEnv: e.NODE_ENV,
    host: e.HOST,
    port: e.PORT,
    logLevel: e.LOG_LEVEL,
    databasePath: e.DATABASE_PATH,
    storageDir: e.STORAGE_DIR,
    apiPublicUrl: e.API_PUBLIC_URL,
    webBaseUrl: e.WEB_BASE_URL,
    webRevalidateUrl: e.WEB_REVALIDATE_URL ?? `${e.WEB_BASE_URL}${WEB_WEBHOOK_PATHS.menuRevalidation}`,
    dailyResetJobEnabled: e.DAILY_RESET_JOB_ENABLED === "true",
    corsOrigins,
    internalSecret: e.API_INTERNAL_SECRET,
    trustProxy: e.TRUST_PROXY,
    sessionTtlDays: e.SESSION_TTL_DAYS,
    resend: e.RESEND_API_KEY && e.EMAIL_FROM ? { apiKey: e.RESEND_API_KEY, from: e.EMAIL_FROM } : null,
    emailOutboxDir: e.EMAIL_OUTBOX_DIR ?? null,
    google:
      e.GOOGLE_CLIENT_ID && e.GOOGLE_CLIENT_SECRET
        ? { clientId: e.GOOGLE_CLIENT_ID, clientSecret: e.GOOGLE_CLIENT_SECRET }
        : null,
    ai: e.AI_BASE_URL && e.AI_API_KEY && e.AI_MODEL ? { baseUrl: e.AI_BASE_URL, apiKey: e.AI_API_KEY, model: e.AI_MODEL } : null,
    docs: {
      enabled: docsEnabled(e),
      credentials: e.DOCS_USER && e.DOCS_PASSWORD ? { user: e.DOCS_USER, password: e.DOCS_PASSWORD } : null,
    },
  };
}
