import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import BetterSqlite3 from "better-sqlite3";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { applyMigration, applyMigrations } from "../helpers/migrations";

/** V6 (visitas de la carta, specs/visitas/spec.md §5) sobre una BD con V1–V5 y datos. */
describe("migración V6 (menu_visits)", () => {
  let dir: string;
  let sqlite: BetterSqlite3.Database;

  const T0 = "2026-12-01T10:00:00.000Z";
  const BUSINESS = "00000000-0000-4000-8000-000000000001";

  const insertVisit = (values: Partial<Record<string, unknown>> = {}) =>
    sqlite
      .prepare(
        `INSERT INTO menu_visits (business_id, visited_at, local_date, local_hour, local_weekday, device_language, source)
         VALUES (@business_id, @visited_at, @local_date, @local_hour, @local_weekday, @device_language, @source)`,
      )
      .run({
        business_id: BUSINESS,
        visited_at: T0,
        local_date: "2026-12-01",
        local_hour: 11,
        local_weekday: 2,
        device_language: "es",
        source: "qr",
        ...values,
      });

  beforeEach(() => {
    dir = mkdtempSync(path.join(tmpdir(), "cartela-v6-"));
    sqlite = new BetterSqlite3(path.join(dir, "cartela.db"));
    sqlite.pragma("foreign_keys = ON");
    applyMigrations(sqlite, { upTo: 5 });
    sqlite
      .prepare(
        `INSERT INTO businesses (id, name, slug, template_id, created_at, updated_at)
         VALUES (?, 'Bar V5', 'bar-v5', 'mantel', ?, ?)`,
      )
      .run(BUSINESS, T0, T0);
    applyMigration(sqlite, 6);
  });

  afterEach(() => {
    sqlite?.close();
    rmSync(dir, { recursive: true, force: true });
  });

  it("crea la tabla y el índice (business_id, local_date) sin tocar los datos existentes", () => {
    expect(sqlite.prepare("SELECT slug FROM businesses").all()).toEqual([{ slug: "bar-v5" }]);
    const columns = (sqlite.prepare("PRAGMA table_info(menu_visits)").all() as { name: string }[]).map((c) => c.name);
    expect(columns).toEqual([
      "id",
      "business_id",
      "visited_at",
      "local_date",
      "local_hour",
      "local_weekday",
      "device_language",
      "source",
    ]);
    const index = sqlite.prepare("PRAGMA index_info(menu_visits_business_date_idx)").all() as { name: string }[];
    expect(index.map((column) => column.name)).toEqual(["business_id", "local_date"]);
  });

  it("acepta visitas válidas (idioma de 2–3 letras o desconocido)", () => {
    insertVisit();
    insertVisit({ device_language: "ast", source: "link" });
    insertVisit({ device_language: null });
    expect(sqlite.prepare("SELECT COUNT(*) AS n FROM menu_visits").get()).toEqual({ n: 3 });
  });

  it.each([
    ["hora fuera de rango", { local_hour: 24 }],
    ["día de la semana fuera de rango", { local_weekday: 0 }],
    ["día de la semana fuera de rango (8)", { local_weekday: 8 }],
    ["idioma en mayúsculas", { device_language: "ES" }],
    ["idioma con región", { device_language: "en-gb" }],
    ["idioma de una letra", { device_language: "e" }],
    ["origen desconocido", { source: "email" }],
    ["fecha local sin formato", { local_date: "1/12/2026" }],
    ["negocio inexistente", { business_id: "00000000-0000-4000-8000-000000000099" }],
  ])("rechaza %s", (_name, values) => {
    expect(() => insertVisit(values)).toThrow();
  });

  it("se borran en cascada con el negocio", () => {
    insertVisit();
    sqlite.prepare("DELETE FROM businesses WHERE id = ?").run(BUSINESS);
    expect(sqlite.prepare("SELECT COUNT(*) AS n FROM menu_visits").get()).toEqual({ n: 0 });
  });
});
