import { describe, expect, it } from "vitest";

import type { MenuTemplateGround } from "@/lib/menu-colors";
import { MENU_TEMPLATE_MANIFESTS } from "@/lib/public-menu/template";

import { colorPreviewForGround, getColorPreview } from "./appearance";

/*
 * Avisos del panel por paleta base. Las paletas concretas son el objeto del test (las de las
 * plantillas de la fase 1, incluida una oscura aunque hoy no haya ninguna implementada).
 */
const WHITE: MenuTemplateGround = { tone: "light", background: "#FFFFFF" };
const IVORY: MenuTemplateGround = { tone: "light", background: "#F6F3EE" };
const DARK: MenuTemplateGround = { tone: "dark", background: "#0F0E0D" };

/** Vista previa con la paleta #FFFFFF clara. */
function white(hex: string, options?: Parameters<typeof colorPreviewForGround>[2]) {
  return colorPreviewForGround(hex, WHITE, options);
}

describe("colorPreviewForGround (paleta #FFFFFF)", () => {
  it("no avisa si el color ya cumple AA (azul por defecto)", () => {
    expect(white("#1F4E79").adjusted).toBe(false);
  });

  it("avisa si se ha oscurecido el texto (amarillo)", () => {
    const preview = white("#ffd60a");
    expect(preview.base).toBe("#FFD60A");
    expect(preview.colors.primary).toBe("#FFD60A");
    expect(preview.adjusted).toBe(true);
  });

  it("avisa si se ha oscurecido la superficie (rojo medio)", () => {
    expect(white("#E63946").adjusted).toBe(true);
  });

  it("hex no válido usa el color por defecto sin avisar", () => {
    const preview = white("#12");
    expect(preview.base).toBe("#1F4E79");
    expect(preview.adjusted).toBe(false);
  });
});

describe("colorPreviewForGround: acento y fondo", () => {
  it("sin acento ni fondo no avisa por ellos y conserva `adjusted` = principal", () => {
    const preview = white("#ffd60a");
    expect(preview.accent).toBeNull();
    expect(preview.background).toBeNull();
    expect(preview.primaryAdjusted).toBe(true);
    expect(preview.accentAdjusted).toBe(false);
    expect(preview.backgroundAdjusted).toBe(false);
    expect(preview.adjusted).toBe(true);
  });

  it("acento que se oscurece para leerse → accentAdjusted", () => {
    const preview = white("#1F4E79", { accent: "#e63946" });
    expect(preview.accent).toBe("#E63946");
    expect(preview.accentAdjusted).toBe(true);
    expect(preview.primaryAdjusted).toBe(false);
    expect(preview.adjusted).toBe(true);
  });

  it("acento que ya cumple → sin aviso", () => {
    expect(white("#1F4E79", { accent: "#7F1D1D" }).accentAdjusted).toBe(false);
  });

  it("fondo de tono medio que se aclara → backgroundAdjusted", () => {
    const preview = white("#1F4E79", { background: "#808080" });
    expect(preview.background).toBe("#808080");
    expect(preview.backgroundAdjusted).toBe(true);
    expect(preview.colors.surfaces?.background).toBe("#A0A0A0");
  });

  it("fondo claro que ya cumple → sin aviso", () => {
    const preview = white("#1F4E79", { background: "#FBF8F2" });
    expect(preview.backgroundAdjusted).toBe(false);
    expect(preview.backgroundToned).toBe(false);
    expect(preview.adjusted).toBe(false);
  });

  it("valores no válidos = automático (el fondo de la plantilla)", () => {
    const preview = white("#1F4E79", { accent: "rojo", background: "#12" });
    expect(preview.accent).toBeNull();
    expect(preview.background).toBeNull();
    expect(preview.colors.surfaces.background).toBe("#FFFFFF");
  });
});

describe("getColorPreview: deriva con la paleta de la plantilla", () => {
  it.each(MENU_TEMPLATE_MANIFESTS.map((m) => [m.id, m] as const))("%s", (_id, manifest) => {
    const options = { accent: "#E63946", background: "#808080" };
    expect(getColorPreview("#1F4E79", manifest.id, options)).toEqual(
      colorPreviewForGround("#1F4E79", manifest.ground, options),
    );
    expect(getColorPreview("#1F4E79", manifest.id).colors.surfaces.background).toBe(manifest.ground.background);
  });
});

describe("colorPreviewForGround: según el tono de la paleta", () => {
  it("los colores son los de la paleta (marfil)", () => {
    expect(colorPreviewForGround("#1F4E79", IVORY, { accent: "#E63946" }).colors.surfaces.background).toBe("#F6F3EE");
  });

  it("la paleta oscura es oscura sin fondo y no avisa del fondo", () => {
    const preview = colorPreviewForGround("#1F4E79", DARK);
    expect(preview.colors.tone).toBe("dark");
    expect(preview.backgroundToned).toBe(false);
    expect(preview.backgroundAdjusted).toBe(false);
  });

  it("fondo claro en paleta oscura → backgroundToned (no backgroundAdjusted)", () => {
    const preview = colorPreviewForGround("#1F4E79", DARK, { background: "#FBF8F2" });
    expect(preview.backgroundToned).toBe(true);
    expect(preview.backgroundAdjusted).toBe(false);
    expect(preview.adjusted).toBe(true);
    expect(preview.colors.tone).toBe("dark");
  });

  it("fondo ya oscuro en paleta oscura → se usa tal cual, sin aviso", () => {
    const preview = colorPreviewForGround("#1F4E79", DARK, { background: "#1C1A17" });
    expect(preview.backgroundToned).toBe(false);
    expect(preview.colors.surfaces.background).toBe("#1C1A17");
  });

  it("fondo de tono medio en paleta clara → backgroundAdjusted (no backgroundToned)", () => {
    const preview = colorPreviewForGround("#1F4E79", IVORY, { background: "#808080" });
    expect(preview.backgroundAdjusted).toBe(true);
    expect(preview.backgroundToned).toBe(false);
  });

  it("el principal se corrige contra la paleta", () => {
    // El azul por defecto se lee en las claras; en la oscura su texto se aclara.
    expect(white("#1F4E79").primaryAdjusted).toBe(false);
    expect(colorPreviewForGround("#1F4E79", DARK).primaryAdjusted).toBe(true);
  });
});
