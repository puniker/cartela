import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import BetterSqlite3 from "better-sqlite3";
import type { FastifyInstance, InjectOptions, LightMyRequestResponse } from "fastify";
import { pino } from "pino";

import type { AppConfig } from "../../src/config";
import { createContainer, type Container, type ContainerOverrides } from "../../src/container";
import { buildApp } from "../../src/http/app";
import type { RateLimits } from "../../src/http/plugins/security";
import { openDatabase } from "../../src/infrastructure/sqlite/database";
import {
  FakeAiMenuReader,
  FakeOAuthProvider,
  MemoryEmailSender,
  MemoryPublicMenuCache,
  TestClock,
  fastPasswordHasher,
} from "./fakes";
import { applyMigrations } from "./migrations";

export const INTERNAL_SECRET = "test-internal-secret-0123456789-abcdefghij";
export const WEB_BASE_URL = "https://web.example.test";
export const API_PUBLIC_URL = "https://api.example.test";

const GENEROUS: RateLimits = {
  default: { max: 100_000, timeWindow: 60_000 },
  auth: { max: 100_000, timeWindow: 60_000 },
  authEmail: { max: 100_000, timeWindow: 60_000 },
  upload: { max: 100_000, timeWindow: 60_000 },
  visit: { max: 100_000, timeWindow: 60_000 },
  importProposal: { max: 100_000, timeWindow: 60_000 },
};

export type TestApp = {
  app: FastifyInstance;
  container: Container;
  sqlite: BetterSqlite3.Database;
  clock: TestClock;
  emails: MemoryEmailSender;
  oauth: FakeOAuthProvider;
  /** IA falsa: nunca hay llamadas reales. */
  ai: FakeAiMenuReader;
  /** Revalidaciones de la carta pública pedidas a la web (sin red). */
  publicMenuCache: MemoryPublicMenuCache;
  storageDir: string;
  close(): Promise<void>;
};

export function testConfig(dir: string): AppConfig {
  return {
    nodeEnv: "test",
    host: "127.0.0.1",
    port: 0,
    logLevel: "silent",
    databasePath: path.join(dir, "cartela.db"),
    storageDir: path.join(dir, "files"),
    apiPublicUrl: API_PUBLIC_URL,
    webBaseUrl: WEB_BASE_URL,
    webRevalidateUrl: `${WEB_BASE_URL}/api/revalidate`,
    dailyResetJobEnabled: false,
    corsOrigins: [WEB_BASE_URL],
    internalSecret: INTERNAL_SECRET,
    trustProxy: false,
    sessionTtlDays: 30,
    resend: null,
    emailOutboxDir: null,
    google: null,
    ai: null,
    docs: { enabled: false, credentials: null },
  };
}

/** Directorio temporal con una BD SQLite ya migrada con los `V*__*.sql`. */
export function createMigratedDatabase(): { dir: string; databasePath: string } {
  const dir = mkdtempSync(path.join(tmpdir(), "cartela-api-test-"));
  const databasePath = path.join(dir, "cartela.db");
  const sqlite = new BetterSqlite3(databasePath);
  applyMigrations(sqlite);
  sqlite.close();
  return { dir, databasePath };
}

/** API completa sobre SQLite temporal y un directorio de ficheros temporal. */
export async function createTestApp(
  options: { rateLimits?: Partial<RateLimits>; overrides?: ContainerOverrides } = {},
): Promise<TestApp> {
  const { dir, databasePath } = createMigratedDatabase();
  const config = testConfig(dir);
  const logger = pino({ level: "silent" });
  const connection = openDatabase(databasePath);
  const clock = new TestClock();
  const emails = new MemoryEmailSender();
  const oauth = new FakeOAuthProvider();
  const publicMenuCache = new MemoryPublicMenuCache();
  const ai = new FakeAiMenuReader();

  const container = createContainer(config, logger, {
    connection,
    clock,
    emails,
    oauth,
    publicMenuCache,
    ai,
    passwords: fastPasswordHasher(),
    ...options.overrides,
  });

  const app = await buildApp({
    config,
    useCases: container.useCases,
    files: container.context.files,
    logger,
    rateLimits: { ...GENEROUS, ...options.rateLimits },
    validateResponses: true,
  });
  await app.ready();

  return {
    app,
    container,
    sqlite: connection.sqlite,
    clock,
    emails,
    oauth,
    ai,
    publicMenuCache,
    storageDir: config.storageDir,
    async close() {
      await app.close();
      await container.close();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

type CallOptions = {
  token?: string | null;
  body?: unknown;
  internalKey?: string | null;
  headers?: Record<string, string>;
};

/** Petición a la API como lo haría Next: con internal key y, si se indica, sesión. */
export function call(
  t: TestApp,
  method: InjectOptions["method"],
  url: string,
  options: CallOptions = {},
): Promise<LightMyRequestResponse> {
  const headers: Record<string, string> = { ...options.headers };
  const internalKey = options.internalKey === undefined ? INTERNAL_SECRET : options.internalKey;
  if (internalKey !== null) headers["x-internal-key"] = internalKey;
  if (options.token) headers.authorization = `Bearer ${options.token}`;
  return t.app.inject({
    method,
    url,
    headers,
    ...(options.body === undefined ? {} : { payload: options.body as InjectOptions["payload"] }),
  });
}

export const DEFAULT_PASSWORD = "contraseña-segura-1";

/** Registro → verificación → sesión. Devuelve el token de sesión y el id del usuario. */
export async function registerUser(
  t: TestApp,
  email: string,
  password: string = DEFAULT_PASSWORD,
): Promise<{ token: string; userId: string }> {
  const signup = await call(t, "POST", "/v1/auth/signup", { body: { email, password, accepted_privacy: true } });
  if (signup.statusCode !== 201) throw new Error(`signup ${signup.statusCode}: ${signup.body}`);
  const verify = await call(t, "POST", "/v1/auth/verify-email", {
    body: { token: t.emails.tokenFor(email, "signup") },
  });
  if (verify.statusCode !== 200) throw new Error(`verify ${verify.statusCode}: ${verify.body}`);
  const json = verify.json() as { session: { token: string }; user: { id: string } };
  return { token: json.session.token, userId: json.user.id };
}

export async function createBusiness(
  t: TestApp,
  token: string,
  slug: string,
  name = `Bar ${slug}`,
): Promise<{ id: string; slug: string }> {
  const response = await call(t, "POST", "/v1/businesses", { token, body: { name, slug } });
  if (response.statusCode !== 201) throw new Error(`createBusiness ${response.statusCode}: ${response.body}`);
  return response.json() as { id: string; slug: string };
}

export async function createCategory(t: TestApp, token: string, businessId: string, name: string): Promise<string> {
  const response = await call(t, "POST", `/v1/businesses/${businessId}/categories`, {
    token,
    body: { translations: { es: { name } } },
  });
  if (response.statusCode !== 201) throw new Error(`createCategory ${response.statusCode}: ${response.body}`);
  return (response.json() as { id: string }).id;
}

export async function createDish(
  t: TestApp,
  token: string,
  businessId: string,
  categoryId: string,
  name: string,
  extra: Record<string, unknown> = {},
): Promise<string> {
  const response = await call(t, "POST", `/v1/businesses/${businessId}/dishes`, {
    token,
    body: { category_id: categoryId, translations: { es: { name } }, price: 9.5, allergen_codes: [], ...extra },
  });
  if (response.statusCode !== 201) throw new Error(`createDish ${response.statusCode}: ${response.body}`);
  return (response.json() as { id: string }).id;
}

/** Inserta un miembro `staff` directamente en BD (la gestión de equipo está fuera de alcance). */
export function insertStaffMember(t: TestApp, businessId: string, userId: string): void {
  t.sqlite
    .prepare("INSERT INTO business_members (business_id, user_id, role, created_at) VALUES (?, ?, 'staff', ?)")
    .run(businessId, userId, t.clock.now().toISOString());
}

export function errorCode(response: LightMyRequestResponse): string | undefined {
  return (response.json() as { error?: { code?: string } }).error?.code;
}

/** Bytes mínimos con firma real de cada tipo. */
export const IMAGE_BYTES = {
  png: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52]),
  jpeg: Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]),
  webp: Buffer.concat([Buffer.from("RIFF"), Buffer.from([0x24, 0x00, 0x00, 0x00]), Buffer.from("WEBPVP8 ")]),
};
