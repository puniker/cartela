import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { isOpaqueToken, isInternalPath } from "./auth";
import { isValidPrice } from "./common";

/**
 * Los subpaths de constantes y helpers (todos salvo `.` y `./schemas`) se importan desde el
 * JS de cliente de la web: no pueden arrastrar zod ni ninguna otra dependencia en runtime.
 * Se recorren sus imports de valor de forma transitiva; los `import type` se ignoran porque
 * desaparecen al compilar.
 */
const PACKAGE_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const ZOD_ALLOWED_SUBPATHS = new Set([".", "./schemas"]);

const IMPORT_PATTERN = /^\s*(import|export)\s+([^;]*?)\s+from\s+["']([^"']+)["']/gm;
const SIDE_EFFECT_IMPORT_PATTERN = /^\s*import\s+["']([^"']+)["']/gm;

function isTypeOnly(clause: string): boolean {
  const trimmed = clause.trim();
  if (trimmed.startsWith("type ")) return true;
  const braces = trimmed.match(/^\{([\s\S]*)\}$/);
  if (!braces) return false;
  const specifiers = braces[1]!
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return specifiers.length > 0 && specifiers.every((s) => s.startsWith("type "));
}

/** Especificadores importados en runtime por un fichero. */
function valueImports(file: string): string[] {
  const source = readFileSync(file, "utf8");
  const found: string[] = [];
  for (const match of source.matchAll(IMPORT_PATTERN)) {
    if (!isTypeOnly(match[2]!)) found.push(match[3]!);
  }
  for (const match of source.matchAll(SIDE_EFFECT_IMPORT_PATTERN)) found.push(match[1]!);
  if (/\bimport\s*\(/.test(source)) found.push("<import() dinámico>");
  return found;
}

/** Dependencias externas alcanzables desde `entry` siguiendo los imports relativos. */
function externalDependencies(entry: string): string[] {
  const external = new Set<string>();
  const visited = new Set<string>();
  const pending = [entry];
  while (pending.length > 0) {
    const file = pending.pop()!;
    if (visited.has(file)) continue;
    visited.add(file);
    for (const specifier of valueImports(file)) {
      if (specifier.startsWith(".")) {
        pending.push(resolve(dirname(file), specifier.endsWith(".ts") ? specifier : `${specifier}.ts`));
      } else {
        external.add(`${specifier} (desde ${file.slice(PACKAGE_DIR.length + 1)})`);
      }
    }
  }
  return [...external];
}

const exportsMap = JSON.parse(readFileSync(resolve(PACKAGE_DIR, "package.json"), "utf8")).exports as Record<
  string,
  string
>;
const pureSubpaths = Object.entries(exportsMap).filter(([subpath]) => !ZOD_ALLOWED_SUBPATHS.has(subpath));

describe("subpaths sin dependencias (aptos para el JS de cliente)", () => {
  it("hay subpaths puros que comprobar", () => {
    expect(pureSubpaths.map(([subpath]) => subpath)).toEqual(
      expect.arrayContaining([
        "./languages",
        "./allergens",
        "./slug",
        "./translations",
        "./business",
        "./common",
        "./qr",
      ]),
    );
  });

  it.each(pureSubpaths)("%s no importa zod ni otras dependencias", (_subpath, target) => {
    expect(externalDependencies(resolve(PACKAGE_DIR, target))).toEqual([]);
  });

  it("el detector sí ve zod en ./schemas", () => {
    const deps = externalDependencies(resolve(PACKAGE_DIR, exportsMap["./schemas"]!));
    expect(deps.some((dep) => dep.startsWith("zod "))).toBe(true);
  });
});

describe("helpers puros", () => {
  it("isValidPrice", () => {
    for (const ok of [0, 12.5, 12.55, 0.1 + 0.2, 99_999_999.99]) expect(isValidPrice(ok)).toBe(true);
    for (const ko of [-0.01, 12.555, 100_000_000, Number.NaN, Number.POSITIVE_INFINITY, "12", null]) {
      expect(isValidPrice(ko)).toBe(false);
    }
  });

  it("isOpaqueToken", () => {
    expect(isOpaqueToken("q3Z0bG9yZW0taXBzdW0")).toBe(true);
    expect(isOpaqueToken("corto")).toBe(false);
    expect(isOpaqueToken("q3Z0bG9yZW0taXBzdW0+/=")).toBe(false);
    expect(isOpaqueToken("x".repeat(257))).toBe(false);
    expect(isOpaqueToken(undefined)).toBe(false);
  });

  it("isInternalPath", () => {
    expect(isInternalPath("/panel/carta?x=1")).toBe(true);
    for (const path of ["https://evil.com", "//evil.com", "/\\evil.com", "panel", "/a\nb", `/${"a".repeat(512)}`]) {
      expect(isInternalPath(path)).toBe(false);
    }
  });
});
