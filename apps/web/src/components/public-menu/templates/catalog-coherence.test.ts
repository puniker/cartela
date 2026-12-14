import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { DEFAULT_TEMPLATE_ID } from "@cartela/shared/business";
import { describe, expect, it } from "vitest";

import { DEFAULT_MENU_TEMPLATE, MENU_TEMPLATE_IDS } from "@/lib/public-menu/template";

/*
 * Coherencia entre las plantillas implementadas (manifiestos) y el catálogo de la BD (tabla
 * `templates`, migraciones Flyway de apps/api/db/migrations, la fuente de verdad del esquema):
 * - toda plantilla implementada tiene su fila (si no, la API la rechaza y no sale en el selector);
 * - toda plantilla gratuita del catálogo está implementada (si no, quedaría oculta y no se podría
 *   elegir: la fila sobra o falta la carpeta);
 * - `DEFAULT_TEMPLATE_ID` de @cartela/shared (con el que la API crea SIEMPRE los negocios) es la
 *   plantilla `isDefault`. El `DEFAULT 'clasica'` de `businesses.template_id` (V1) quedó sin uso a
 *   propósito en V5 (cambiarlo en SQLite obliga a reconstruir la tabla): no se compara.
 *
 * Parseo deliberadamente simple. Entiende, en orden de versión:
 * - `INSERT INTO templates (<columnas>) VALUES (...), (...);` con literales '...' ('' escapado),
 *   números y NULL;
 * - `UPDATE templates SET is_premium = <0|1> WHERE id = '<id>';`
 * - `DELETE FROM templates WHERE id = '<id>';`
 * - `template_id ... DEFAULT '<id>'` (gana la última aparición).
 * NO entiende: INSERT ... SELECT, UPDATE/DELETE con otras condiciones, comentarios que contengan
 * estas sentencias, ni SQL generado. Si una migración usa algo así, amplía el parseo aquí.
 */

const MIGRATIONS_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "../../../../../api/db/migrations");

type Row = { id: string; isPremium: boolean };

/** Sentencias que el parseo entiende (ver arriba); el último alternativo es el DEFAULT de `template_id`. */
const CATALOG_STATEMENTS =
  /INSERT\s+INTO\s+templates\s*\(([^)]*)\)\s*VALUES\s*([\s\S]*?);|UPDATE\s+templates\s+SET\s+is_premium\s*=\s*([01])\s+WHERE\s+id\s*=\s*'([^']+)'\s*;|DELETE\s+FROM\s+templates\s+WHERE\s+id\s*=\s*'([^']+)'\s*;|template_id\s+TEXT[^,]*?DEFAULT\s+'([^']+)'/gi;

/** Cualquier sentencia que escriba en `templates` (también las que el parseo no entiende). */
const TEMPLATE_WRITES =
  /\b(?:INSERT(?:\s+OR\s+\w+)?\s+INTO|REPLACE\s+INTO|UPDATE(?:\s+OR\s+\w+)?|DELETE\s+FROM)\s+["`]?templates["`]?(?=[\s(;])/gi;

function migrations(): { name: string; sql: string }[] {
  return readdirSync(MIGRATIONS_DIR)
    .map((name) => ({ name, version: /^V(\d+)__.+\.sql$/.exec(name)?.[1] }))
    .filter((m): m is { name: string; version: string } => m.version !== undefined)
    .sort((a, b) => Number(a.version) - Number(b.version))
    .map(({ name }) => ({ name, sql: readFileSync(join(MIGRATIONS_DIR, name), "utf8") }));
}

/** Quita los comentarios `-- ...` (fuera de literales) para no confundirlos con sentencias. */
function stripComments(sql: string): string {
  let out = "";
  let inString = false;
  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i]!;
    if (inString) {
      out += ch;
      if (ch === "'" && sql[i + 1] === "'") {
        // '' escapado: sigue dentro del literal.
        out += "'";
        i++;
      } else if (ch === "'") {
        inString = false;
      }
    } else if (ch === "'") {
      inString = true;
      out += ch;
    } else if (ch === "-" && sql[i + 1] === "-") {
      while (i < sql.length && sql[i] !== "\n") i++;
      out += "\n";
    } else {
      out += ch;
    }
  }
  return out;
}

/** Tuplas `( ... ), ( ... )` de un VALUES: cada valor como string (literal sin comillas) o token. */
function parseTuples(values: string): string[][] {
  const tuples: string[][] = [];
  let i = 0;
  while (i < values.length) {
    if (values[i] !== "(") {
      i++;
      continue;
    }
    i++;
    const tuple: string[] = [];
    let token = "";
    while (i < values.length && values[i] !== ")") {
      const ch = values[i]!;
      if (ch === "'") {
        i++;
        while (i < values.length) {
          if (values[i] === "'" && values[i + 1] === "'") {
            token += "'";
            i += 2;
          } else if (values[i] === "'") {
            i++;
            break;
          } else {
            token += values[i++];
          }
        }
      } else if (ch === ",") {
        tuple.push(token.trim());
        token = "";
        i++;
      } else {
        token += ch;
        i++;
      }
    }
    tuple.push(token.trim());
    tuples.push(tuple);
    i++;
  }
  return tuples;
}

function readCatalog(): { rows: Map<string, Row>; defaultTemplate: string | null } {
  const rows = new Map<string, Row>();
  let defaultTemplate: string | null = null;

  for (const { sql: raw } of migrations()) {
    const sql = stripComments(raw);
    for (const m of sql.matchAll(CATALOG_STATEMENTS)) {
      if (m[1] !== undefined) {
        const columns = m[1].split(",").map((c) => c.trim().toLowerCase());
        const idAt = columns.indexOf("id");
        const premiumAt = columns.indexOf("is_premium");
        for (const tuple of parseTuples(m[2]!)) {
          const id = tuple[idAt]!;
          rows.set(id, { id, isPremium: premiumAt >= 0 && tuple[premiumAt] === "1" });
        }
      } else if (m[4] !== undefined) {
        const row = rows.get(m[4]);
        if (row) row.isPremium = m[3] === "1";
      } else if (m[5] !== undefined) {
        rows.delete(m[5]);
      } else if (m[6] !== undefined) {
        defaultTemplate = m[6];
      }
    }
  }
  return { rows, defaultTemplate };
}

describe("parseo de migraciones", () => {
  it("valores con comas, paréntesis y comillas escapadas", () => {
    expect(parseTuples("('a', 'Uno, (dos)', 'It''s', 0, 1),\n  ('b', 'x', NULL, 1, 2)")).toEqual([
      ["a", "Uno, (dos)", "It's", "0", "1"],
      ["b", "x", "NULL", "1", "2"],
    ]);
  });

  it("los comentarios no cuentan", () => {
    expect(stripComments("SELECT '--no' -- sí\nX")).toBe("SELECT '--no' \nX");
  });

  it("encuentra el catálogo y el DEFAULT de businesses.template_id", () => {
    const { rows, defaultTemplate } = readCatalog();
    expect(rows.size).toBeGreaterThan(0);
    expect(defaultTemplate).not.toBeNull();
  });

  it.each(migrations().map(({ name, sql }) => [name, sql] as const))("%s: no hay sentencias sobre templates sin entender", (name, sql) => {
    const stripped = stripComments(sql);
    const understood = new Set([...stripped.matchAll(CATALOG_STATEMENTS)].map((m) => m.index));
    const unknown = [...stripped.matchAll(TEMPLATE_WRITES)]
      .filter((m) => !understood.has(m.index))
      .map((m) => stripped.slice(m.index, m.index + 80).replace(/\s+/g, " "));
    expect(unknown, `${name}: hay sentencias sobre templates que este test no entiende; amplía el parseo`).toEqual([]);
  });
});

describe("catálogo de la BD frente a plantillas implementadas", () => {
  const { rows } = readCatalog();

  it.each(MENU_TEMPLATE_IDS.map((id) => [id]))("%s (implementada) tiene fila en `templates`", (id) => {
    expect(
      rows.has(id),
      `Falta la fila de «${id}» en la tabla templates: añade la migración V<n+1>__template_${id}.sql (templates/README.md).`,
    ).toBe(true);
  });

  it("toda plantilla gratuita del catálogo está implementada", () => {
    const free = [...rows.values()].filter((r) => !r.isPremium).map((r) => r.id);
    expect(free.filter((id) => !(MENU_TEMPLATE_IDS as readonly string[]).includes(id)), "gratuitas sin carpeta").toEqual([]);
  });

  it("DEFAULT_TEMPLATE_ID (con el que la API crea los negocios) es la plantilla isDefault", () => {
    expect(DEFAULT_TEMPLATE_ID).toBe(DEFAULT_MENU_TEMPLATE);
  });

  it("la plantilla isDefault tiene fila gratuita en el catálogo", () => {
    expect(rows.get(DEFAULT_MENU_TEMPLATE)?.isPremium).toBe(false);
  });
});
