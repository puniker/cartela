import BetterSqlite3 from "better-sqlite3";
import { Kysely, SqliteDialect } from "kysely";

import type { DatabaseSchema } from "./schema";

export type Db = Kysely<DatabaseSchema>;

export type SqliteConnection = {
  /** Conexión nativa (la usan los tests para preparar datos). */
  sqlite: BetterSqlite3.Database;
  db: Db;
  close(): Promise<void>;
};

/**
 * Pragmas que fija la API al abrir la conexión (plan §3). WAL queda persistido en el
 * fichero; el resto es por conexión.
 */
export function applyPragmas(sqlite: BetterSqlite3.Database): void {
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  sqlite.pragma("busy_timeout = 5000");
  sqlite.pragma("synchronous = NORMAL");
}

/** Comprueba que Flyway ha creado el esquema: la API nunca crea ni migra la BD. */
function assertSchemaPresent(sqlite: BetterSqlite3.Database): void {
  const row = sqlite
    .prepare("SELECT count(*) AS n FROM sqlite_master WHERE type = 'table' AND name IN ('businesses', 'users')")
    .get() as { n: number };
  if (row.n !== 2) {
    throw new Error("La base de datos no tiene el esquema. Ejecuta las migraciones con Flyway (pnpm --filter @cartela/api db:migrate).");
  }
}

export function openDatabase(path: string, options: { fileMustExist?: boolean } = {}): SqliteConnection {
  const sqlite = new BetterSqlite3(path, { fileMustExist: options.fileMustExist ?? true });
  try {
    applyPragmas(sqlite);
    assertSchemaPresent(sqlite);
  } catch (error) {
    sqlite.close();
    throw error;
  }

  const db = new Kysely<DatabaseSchema>({ dialect: new SqliteDialect({ database: sqlite }) });
  return {
    sqlite,
    db,
    async close() {
      await db.destroy();
      if (sqlite.open) sqlite.close();
    },
  };
}

export function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof BetterSqlite3.SqliteError &&
    (error.code === "SQLITE_CONSTRAINT_UNIQUE" || error.code === "SQLITE_CONSTRAINT_PRIMARYKEY")
  );
}

export function toBool(value: number): boolean {
  return value === 1;
}

export function fromBool(value: boolean): number {
  return value ? 1 : 0;
}
