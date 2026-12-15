import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

import { MENU_FONTS } from "@cartela/shared/business";
import { describe, expect, it } from "vitest";

import { MENU_TEMPLATE_MANIFESTS } from "@/lib/public-menu/template";

import { defineMenuTemplate, editableParamsOf, MENU_TEMPLATE_CONTRACT, NO_EDITABLE_PARAMS } from "./define-template";

const byId = (id: string) => MENU_TEMPLATE_MANIFESTS.find((m) => m.id === id)!;

describe("parámetros editables declarados", () => {
  it("Mantel y Mañana: color, acento, fondo y las tres letras", () => {
    for (const id of ["mantel", "manana"]) {
      const e = editableParamsOf(byId(id));
      expect(e.primary && e.accent && e.background).toBe(true);
      expect([...e.fonts].sort()).toEqual(["rounded", "sans", "serif"]);
    }
  });

  it("Noche: color, acento y letra, sin fondo", () => {
    const e = editableParamsOf(byId("noche"));
    expect(e.primary).toBe(true);
    expect(e.accent).toBe(true);
    expect(e.background).toBe(false);
    expect(e.fonts.length).toBeGreaterThan(0);
  });

  it("todas las plantillas lo declaran y las letras pertenecen a MenuFont", () => {
    for (const m of MENU_TEMPLATE_MANIFESTS) {
      expect((m as { editable?: unknown }).editable, `${m.id} no declara editable`).toBeDefined();
      for (const font of m.editable.fonts) expect(MENU_FONTS).toContain(font);
      expect(new Set(m.editable.fonts).size).toBe(m.editable.fonts.length);
    }
  });
});

describe("defineMenuTemplate", () => {
  const base = {
    id: "prueba",
    name: "Prueba",
    description: "Una prueba.",
    ground: { tone: "light", background: "#FFFFFF" },
    headingFont: "serif",
    contract: MENU_TEMPLATE_CONTRACT,
    loadMenu: () => Promise.reject(new Error("no")),
    loadThumbnail: () => Promise.reject(new Error("no")),
  } as const;

  it("sin declaración no hay nada editable", () => {
    const m = defineMenuTemplate(base);
    expect(editableParamsOf(m)).toEqual(NO_EDITABLE_PARAMS);
    expect(NO_EDITABLE_PARAMS).toEqual({ primary: false, accent: false, background: false, fonts: [] });
  });

  it("conserva lo declarado", () => {
    const editable = { primary: true, accent: false, background: false, fonts: ["sans"] } as const;
    expect(editableParamsOf(defineMenuTemplate({ ...base, editable }))).toEqual(editable);
  });
});

describe("ningún fichero común nombra ids de plantilla", () => {
  const SRC = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
  const ids = MENU_TEMPLATE_MANIFESTS.map((m) => m.id);
  const TEMPLATES = "components/public-menu/templates/";

  /** «noche» como franja horaria de las estadísticas: no es una plantilla. */
  const NOT_TEMPLATE_LOGIC = new Set(["lib/visits/view-model.ts"]);

  function walk(dir: string, out: string[] = []): string[] {
    for (const name of readdirSync(dir)) {
      const full = join(dir, name);
      if (statSync(full).isDirectory()) walk(full, out);
      else if (/\.(ts|tsx|css)$/.test(name) && !/\.test\.tsx?$/.test(name)) out.push(full);
    }
    return out;
  }

  it("solo templates/<id>/ y catalog.ts los nombran", () => {
    const offenders: string[] = [];
    for (const file of walk(SRC)) {
      const rel = relative(SRC, file).split(sep).join("/");
      if (NOT_TEMPLATE_LOGIC.has(rel) || rel === `${TEMPLATES}catalog.ts` || ids.some((id) => rel.startsWith(`${TEMPLATES}${id}/`))) continue;
      const text = readFileSync(file, "utf8");
      for (const id of ids) {
        if (new RegExp(`["'\`]${id}["'\`]`).test(text)) offenders.push(`${rel}: "${id}"`);
      }
    }
    expect(offenders).toEqual([]);
  });
});
