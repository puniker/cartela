import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

/**
 * Configuración de los E2E que depende del entorno. El secreto interno se lee de
 * `apps/web/.env.local` en tiempo de ejecución: nunca se copia a ningún fichero ni se imprime.
 */

/** Raíz de la app web (`apps/web`). */
export const WEB_ROOT = path.resolve(__dirname, "..", "..");

/** URL base de la API (sin barra final). */
export const API_URL = (process.env.API_URL ?? "http://localhost:4000").replace(/\/$/, "");

/** Base de la web, para construir URLs absolutas (cookies, comprobaciones de origen). */
export const WEB_URL = (process.env.E2E_BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");

const SECRET_KEY = "API_INTERNAL_SECRET";
let cachedSecret: string | undefined;

/** `API_INTERNAL_SECRET` de `apps/web/.env.local` (o de `process.env` si ya está definido). */
export function internalSecret(): string {
  if (cachedSecret !== undefined) return cachedSecret;
  const fromEnv = process.env[SECRET_KEY]?.trim();
  if (fromEnv) {
    cachedSecret = fromEnv;
    return fromEnv;
  }
  const file = path.join(WEB_ROOT, ".env.local");
  const line = existsSync(file)
    ? readFileSync(file, "utf8")
        .split(/\r?\n/)
        .find((l) => l.startsWith(`${SECRET_KEY}=`))
    : undefined;
  const value = line
    ?.slice(SECRET_KEY.length + 1)
    .trim()
    .replace(/^["']|["']$/g, "");
  if (!value) throw new Error(`Falta ${SECRET_KEY} en apps/web/.env.local (necesario para los E2E con API).`);
  cachedSecret = value;
  return value;
}
