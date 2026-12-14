import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import type BetterSqlite3 from "better-sqlite3";

export const MIGRATIONS_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../db/migrations");

/** `V<n>__<nombre>.sql` en orden de versión, igual que Flyway (hasta `upTo` incluida, si se indica). */
export function migrationFiles(upTo?: number): string[] {
  return readdirSync(MIGRATIONS_DIR)
    .map((file) => ({ file, match: /^V(\d+)__.+\.sql$/.exec(file) }))
    .filter((entry): entry is { file: string; match: RegExpExecArray } => entry.match !== null)
    .filter((entry) => upTo === undefined || Number(entry.match[1]) <= upTo)
    .sort((a, b) => Number(a.match[1]) - Number(b.match[1]))
    .map((entry) => entry.file);
}

/** Aplica una sola migración (`V<version>__*.sql`). */
export function applyMigration(sqlite: BetterSqlite3.Database, version: number): void {
  const file = migrationFiles().find((name) => name.startsWith(`V${version}__`));
  if (!file) throw new Error(`No existe la migración V${version}`);
  const sql = readFileSync(path.join(MIGRATIONS_DIR, file), "utf8");
  sqlite.transaction(() => sqlite.exec(sql))();
}

/**
 * Aplicador mínimo SOLO para tests (sin Java): ejecuta los mismos `V*__*.sql` que Flyway,
 * cada uno en su transacción. La BD de desarrollo y producción se migra siempre con Flyway.
 */
export function applyMigrations(sqlite: BetterSqlite3.Database, options: { upTo?: number } = {}): void {
  for (const file of migrationFiles(options.upTo)) {
    const sql = readFileSync(path.join(MIGRATIONS_DIR, file), "utf8");
    sqlite.transaction(() => sqlite.exec(sql))();
  }
}
