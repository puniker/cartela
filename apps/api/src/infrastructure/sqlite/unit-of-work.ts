import type { Repositories, UnitOfWork } from "../../application/ports";
import type { Db } from "./database";
import { createRepositories } from "./repositories";

/**
 * Transacción de Kysely sobre la única conexión de better-sqlite3: las peticiones
 * concurrentes se serializan en la conexión. No se debe anidar `run` ni hacer E/S lenta
 * (emails, HTTP, argon2) dentro.
 */
export class SqliteUnitOfWork implements UnitOfWork {
  constructor(private readonly db: Db) {}

  run<T>(work: (repos: Repositories) => Promise<T>): Promise<T> {
    return this.db.transaction().execute((trx) => work(createRepositories(trx)));
  }
}
