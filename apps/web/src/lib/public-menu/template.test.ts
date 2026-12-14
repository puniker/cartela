import { MENU_FONTS } from "@cartela/shared/business";
import { describe, expect, it } from "vitest";

import { isMenuTemplateId as isMenuTemplateIdFromSettings } from "@/lib/settings/validation";

import {
  DEFAULT_MENU_TEMPLATE,
  defaultMenuFont,
  getMenuTemplate,
  getMenuTemplateGround,
  isMenuTemplateId,
  MENU_TEMPLATE_IDS,
  MENU_TEMPLATE_MANIFESTS,
  resolveMenuFont,
  resolveMenuTemplate,
  toMenuFont,
} from "./template";

/*
 * API de metadatos de plantillas sobre los manifiestos. Recorre los manifiestos; los ids
 * concretos solo aparecen donde el valor es el objeto del test (Mantel, Noche y Mañana y su paleta).
 * La validez de cada manifiesto la comprueba templates/conformance.test.tsx.
 */

const MANIFESTS = MENU_TEMPLATE_MANIFESTS.map((m) => [m.id, m] as const);
/** Ids que no son plantillas implementadas (premium del catálogo, inventados, vacíos…). */
const NOT_IMPLEMENTED = ["pizarra", "terraza", "vermut", "mercado", "clasica", "moderna", "fila-sin-diseno", "", "CLASICA", "constructor", "__proto__"];

describe("ids implementados", () => {
  it("MENU_TEMPLATE_IDS = ids de los manifiestos, sin repetir", () => {
    expect(MENU_TEMPLATE_IDS).toEqual(MENU_TEMPLATE_MANIFESTS.map((m) => m.id));
    expect(new Set(MENU_TEMPLATE_IDS).size).toBe(MENU_TEMPLATE_IDS.length);
  });

  it.each(MANIFESTS)("%s: implementada y con su manifiesto", (id, manifest) => {
    expect(isMenuTemplateId(id)).toBe(true);
    expect(isMenuTemplateIdFromSettings(id)).toBe(true);
    expect(getMenuTemplate(id)).toBe(manifest);
    expect(resolveMenuTemplate(id)).toBe(id);
  });

  it.each(NOT_IMPLEMENTED.map((id) => [id]))("%j no es una plantilla implementada", (id) => {
    expect(isMenuTemplateId(id)).toBe(false);
    expect(isMenuTemplateIdFromSettings(id)).toBe(false);
    expect(getMenuTemplate(id)).toBeUndefined();
  });

  it("valores que no son string", () => {
    for (const value of [null, undefined, 1, {}, []]) expect(isMenuTemplateId(value)).toBe(false);
  });
});

describe("plantilla por defecto", () => {
  it("es la única con isDefault", () => {
    const defaults = MENU_TEMPLATE_MANIFESTS.filter((m) => "isDefault" in m && m.isDefault);
    expect(defaults.map((m) => m.id)).toEqual([DEFAULT_MENU_TEMPLATE]);
  });

  it("valor concreto: Mantel (spec rediseno-v4 D5)", () => {
    expect(DEFAULT_MENU_TEMPLATE).toBe("mantel");
  });

  it.each([...NOT_IMPLEMENTED, null, undefined].map((id) => [id]))("%j → la de por defecto (paleta y tipografía incluidas)", (id) => {
    const fallback = getMenuTemplate(DEFAULT_MENU_TEMPLATE)!;
    expect(resolveMenuTemplate(id)).toBe(DEFAULT_MENU_TEMPLATE);
    expect(getMenuTemplateGround(id)).toEqual(fallback.ground);
    expect(defaultMenuFont(id)).toBe(fallback.headingFont);
    expect(resolveMenuFont(id, null)).toBe(fallback.headingFont);
  });
});

describe("paleta y tipografía de cada manifiesto", () => {
  it.each(MANIFESTS)("%s: getMenuTemplateGround y defaultMenuFont salen del manifiesto", (id, manifest) => {
    expect(getMenuTemplateGround(id)).toEqual(manifest.ground);
    expect(defaultMenuFont(id)).toBe(manifest.headingFont);
  });

  it("valores concretos (spec rediseno-v4 D5 y D7): Mantel blanco y serif, Noche oscura y sans, Mañana salvia y redondeada", () => {
    expect(getMenuTemplateGround("mantel")).toEqual({ tone: "light", background: "#FFFFFF" });
    expect(getMenuTemplateGround("noche")).toEqual({ tone: "dark", background: "#14101C" });
    expect(getMenuTemplateGround("manana")).toEqual({ tone: "light", background: "#F3F7EF" });
    expect(defaultMenuFont("mantel")).toBe("serif");
    expect(defaultMenuFont("noche")).toBe("sans");
    expect(defaultMenuFont("manana")).toBe("rounded");
  });
});

describe("resolveMenuFont", () => {
  it.each(MANIFESTS)("%s: sin tipografía elegida usa la de la plantilla; la elegida gana", (id, manifest) => {
    expect(resolveMenuFont(id, null)).toBe(manifest.headingFont);
    expect(resolveMenuFont(id, undefined)).toBe(manifest.headingFont);
    for (const font of MENU_FONTS) expect(resolveMenuFont(id, font)).toBe(font);
  });

  it.each(MANIFESTS)("%s: valor no válido → la de la plantilla", (id, manifest) => {
    expect(resolveMenuFont(id, "comic")).toBe(manifest.headingFont);
    expect(resolveMenuFont(id, "SERIF")).toBe(manifest.headingFont);
  });

  it("toMenuFont", () => {
    expect(toMenuFont("SERIF")).toBeNull();
    expect(toMenuFont(1)).toBeNull();
    expect(toMenuFont("rounded")).toBe("rounded");
  });
});
