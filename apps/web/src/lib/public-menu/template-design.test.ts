import { describe, expect, it } from "vitest";

import { deriveMenuColors } from "@/lib/menu-colors";

import {
  defaultMenuFont,
  getMenuTemplateEditable,
  getMenuTemplateGround,
  MENU_TEMPLATE_MANIFESTS,
  resolveMenuDesign,
  resolveMenuFont,
} from "./template";

/* Parámetros declarados por cada plantilla y su efecto en la carta (spec plantillas-carta-rediseno). */

const SAVED = { primary: "#C2410C", accent: "#E63946", background: "#FFF1E6", font: "rounded" } as const;
const noBackground = MENU_TEMPLATE_MANIFESTS.find((m) => !m.editable.background)!;
const withBackground = MENU_TEMPLATE_MANIFESTS.find((m) => m.editable.background)!;

describe("resolveMenuDesign", () => {
  it("una plantilla sin fondo editable ignora el fondo guardado y usa su paleta fija", () => {
    const design = resolveMenuDesign(noBackground.id, SAVED);
    expect(design.background).toBeNull();
    const colors = deriveMenuColors(design.primary, {
      ground: getMenuTemplateGround(noBackground.id),
      accent: design.accent,
      background: design.background,
    });
    expect(colors.surfaces.background).toBe(noBackground.ground.background);
  });

  it("al volver a una plantilla que lo admite se aplica el fondo guardado", () => {
    const design = resolveMenuDesign(withBackground.id, SAVED);
    expect(design.background).toBe(SAVED.background);
    const colors = deriveMenuColors(design.primary, {
      ground: getMenuTemplateGround(withBackground.id),
      accent: design.accent,
      background: design.background,
    });
    expect(colors.surfaces.background.toUpperCase()).not.toBe(withBackground.ground.background.toUpperCase());
  });

  it("los valores guardados no se alteran", () => {
    const input = { ...SAVED };
    resolveMenuDesign(noBackground.id, input);
    expect(input).toEqual(SAVED);
  });

  it("un id desconocido usa los parámetros de la plantilla de respaldo", () => {
    expect(getMenuTemplateEditable("no-existe")).toEqual(getMenuTemplateEditable(undefined));
  });
});

describe("letra permitida", () => {
  it.each(MENU_TEMPLATE_MANIFESTS.map((m) => [m.id, m] as const))("%s: la letra permitida se respeta", (id, m) => {
    for (const font of m.editable.fonts) expect(resolveMenuFont(id, font)).toBe(font);
  });

  it("una letra que la plantilla no permite se ignora y se usa headingFont", () => {
    const restricted = MENU_TEMPLATE_MANIFESTS.find((m) => m.editable.fonts.length < 3);
    if (!restricted) return; // todas permiten las tres: nada que ignorar
    const denied = (["serif", "sans", "rounded"] as const).find((f) => !restricted.editable.fonts.includes(f))!;
    expect(resolveMenuFont(restricted.id, denied)).toBe(restricted.headingFont);
    expect(resolveMenuDesign(restricted.id, { ...SAVED, font: denied }).font).toBe(defaultMenuFont(restricted.id));
  });

  it("una letra no válida se ignora", () => {
    expect(resolveMenuFont(withBackground.id, "comic")).toBe(withBackground.headingFont);
  });
});
