import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import BetterSqlite3 from "better-sqlite3";
import { afterEach, describe, expect, it } from "vitest";

import { applyMigration, applyMigrations } from "../helpers/migrations";

/**
 * V5 sobre una BD con datos de V1–V4 (spec rediseño v4 §4). Se prueba con las foreign keys
 * activas (como better-sqlite3 y la API) y desactivadas (como el driver JDBC de Flyway).
 */
describe("migración V5 (rediseño v4) sobre datos existentes", () => {
  let dir: string;
  let sqlite: BetterSqlite3.Database;

  afterEach(() => {
    sqlite?.close();
    rmSync(dir, { recursive: true, force: true });
  });

  const T0 = "2026-12-01T10:00:00.000Z";
  const T1 = "2026-12-05T18:30:00.000Z";
  const USER = "00000000-0000-4000-8000-0000000000aa";
  const id = (n: number) => `00000000-0000-4000-8000-${n.toString(16).padStart(12, "0")}`;

  /** Negocios con cada plantilla antigua (y uno pro con pizarra), carta, alérgenos, QR y redirecciones. */
  function seedV4Data(): void {
    sqlite
      .prepare("INSERT INTO users (id, email, created_at, updated_at) VALUES (?, 'v4@example.test', ?, ?)")
      .run(USER, T0, T0);
    const businesses: [number, string, string][] = [
      [1, "clasica", "free"],
      [2, "moderna", "free"],
      [3, "minimal", "free"],
      [4, "pizarra", "pro"],
    ];
    for (const [n, template, plan] of businesses) {
      const businessId = id(n);
      sqlite
        .prepare(
          `INSERT INTO businesses (id, name, slug, template_id, plan, font_family, created_by, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, 'serif', ?, ?, ?)`,
        )
        .run(businessId, `Bar ${n}`, `bar-v4-${n}`, template, plan, USER, T0, T0);
      sqlite
        .prepare("INSERT INTO business_members (business_id, user_id, role, created_at) VALUES (?, ?, 'admin', ?)")
        .run(businessId, USER, T0);
      sqlite
        .prepare("INSERT INTO slug_redirects (old_slug, business_id, created_at) VALUES (?, ?, ?)")
        .run(`antiguo-${n}`, businessId, T0);
      sqlite
        .prepare("INSERT INTO qr_designs (business_id, design, created_at, updated_at) VALUES (?, '{\"version\":1}', ?, ?)")
        .run(businessId, T0, T0);

      const categoryId = id(100 + n);
      sqlite
        .prepare(
          `INSERT INTO categories (id, business_id, position, translations, created_at, updated_at)
           VALUES (?, ?, 0, '{"es":{"name":"Tapas"}}', ?, ?)`,
        )
        .run(categoryId, businessId, T0, T0);
      for (const [offset, available] of [
        [0, 1],
        [1, 0],
      ] as const) {
        const dishId = id(200 + n * 10 + offset);
        sqlite
          .prepare(
            `INSERT INTO dishes (id, business_id, category_id, position, price_cents, is_available, translations, created_at, updated_at)
             VALUES (?, ?, ?, ?, 950, ?, '{"es":{"name":"Plato"}}', ?, ?)`,
          )
          .run(dishId, businessId, categoryId, offset, available, T0, available ? T0 : T1);
        sqlite
          .prepare("INSERT INTO dish_allergens (dish_id, business_id, allergen_code) VALUES (?, ?, 'gluten')")
          .run(dishId, businessId);
      }
    }
  }

  const counts = () =>
    Object.fromEntries(
      ["businesses", "business_members", "slug_redirects", "qr_designs", "categories", "dishes", "dish_allergens"].map(
        (table) => [table, (sqlite.prepare(`SELECT count(*) AS n FROM ${table}`).get() as { n: number }).n],
      ),
    );

  it.each([
    ["foreign keys activas", true],
    ["foreign keys desactivadas (Flyway)", false],
  ])("con %s: plantillas, negocios movidos a mantel, agotados y reinicio diario", (_, foreignKeys) => {
    dir = mkdtempSync(path.join(tmpdir(), "cartela-v5-"));
    sqlite = new BetterSqlite3(path.join(dir, "cartela.db"));
    sqlite.pragma(`foreign_keys = ${foreignKeys ? "ON" : "OFF"}`);

    applyMigrations(sqlite, { upTo: 4 });
    seedV4Data();
    const before = counts();

    applyMigration(sqlite, 5);
    sqlite.pragma("foreign_keys = ON");

    // Catálogo.
    expect(sqlite.prepare("SELECT id, name, description, is_premium, position FROM templates ORDER BY position").all()).toEqual([
      { id: "mantel", name: "Mantel", description: "Restaurante", is_premium: 0, position: 1 },
      { id: "noche", name: "Noche", description: "Bar de copas", is_premium: 0, position: 2 },
      { id: "manana", name: "Mañana", description: "Cafetería y zumos", is_premium: 0, position: 3 },
      { id: "pizarra", name: "Pizarra", description: "Taberna", is_premium: 1, position: 4 },
      { id: "terraza", name: "Terraza", description: "Chiringuito", is_premium: 1, position: 5 },
      { id: "vermut", name: "Vermut", description: "Bar de barrio", is_premium: 1, position: 6 },
      { id: "mercado", name: "Mercado", description: "Casa de comidas", is_premium: 1, position: 7 },
    ]);

    // Negocios: las plantillas retiradas pasan a mantel; el resto del negocio no cambia.
    expect(
      sqlite.prepare("SELECT id, template_id, font_family, daily_reset_enabled, last_daily_reset_on, updated_at FROM businesses ORDER BY id").all(),
    ).toEqual([
      { id: id(1), template_id: "mantel", font_family: "serif", daily_reset_enabled: 0, last_daily_reset_on: null, updated_at: T0 },
      { id: id(2), template_id: "mantel", font_family: "serif", daily_reset_enabled: 0, last_daily_reset_on: null, updated_at: T0 },
      { id: id(3), template_id: "mantel", font_family: "serif", daily_reset_enabled: 0, last_daily_reset_on: null, updated_at: T0 },
      { id: id(4), template_id: "pizarra", font_family: "serif", daily_reset_enabled: 0, last_daily_reset_on: null, updated_at: T0 },
    ]);

    // Agotados existentes: hora aproximada = su última modificación; disponibles sin hora.
    expect(sqlite.prepare("SELECT DISTINCT is_available, sold_out_at FROM dishes ORDER BY is_available").all()).toEqual([
      { is_available: 0, sold_out_at: T1 },
      { is_available: 1, sold_out_at: null },
    ]);

    // Nada se ha perdido y la integridad referencial se mantiene.
    expect(counts()).toEqual(before);
    expect(sqlite.pragma("foreign_key_check")).toEqual([]);
    expect(sqlite.pragma("integrity_check")).toEqual([{ integrity_check: "ok" }]);
  });

  it("restricciones nuevas y DEFAULT antiguo de template_id sin efecto", () => {
    dir = mkdtempSync(path.join(tmpdir(), "cartela-v5-"));
    sqlite = new BetterSqlite3(path.join(dir, "cartela.db"));
    applyMigrations(sqlite, { upTo: 4 });
    seedV4Data();
    applyMigration(sqlite, 5);

    const update = (sql: string) => () => sqlite.prepare(sql).run();
    expect(update(`UPDATE dishes SET sold_out_at = '${T1}' WHERE is_available = 1`)).toThrow(/CHECK/);
    expect(update("UPDATE businesses SET daily_reset_enabled = 2")).toThrow(/CHECK/);
    expect(update("UPDATE businesses SET last_daily_reset_on = 'ayer'")).toThrow(/CHECK/);
    expect(update("UPDATE businesses SET last_daily_reset_on = '2026-12-11'")).not.toThrow();
    expect(update("UPDATE businesses SET template_id = 'clasica'")).toThrow(/FOREIGN KEY/);

    // La API siempre fija la plantilla; un INSERT que dependiera del DEFAULT ('clasica', de V1) falla.
    expect(() =>
      sqlite
        .prepare("INSERT INTO businesses (id, name, slug, created_at, updated_at) VALUES (?, 'Sin plantilla', 'sin-plantilla', ?, ?)")
        .run(id(9), T0, T0),
    ).toThrow(/FOREIGN KEY/);
  });
});
