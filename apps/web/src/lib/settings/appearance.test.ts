import { describe, expect, it } from "vitest";

import { getColorPreview } from "./appearance";

describe("getColorPreview", () => {
  it("no avisa si el color ya cumple AA (azul por defecto)", () => {
    expect(getColorPreview("#1F4E79", "moderna").adjusted).toBe(false);
  });

  it("avisa si se ha oscurecido el texto (amarillo)", () => {
    const preview = getColorPreview("#ffd60a", "moderna");
    expect(preview.base).toBe("#FFD60A");
    expect(preview.colors.primary).toBe("#FFD60A");
    expect(preview.adjusted).toBe(true);
  });

  it("avisa si se ha oscurecido la superficie (rojo medio)", () => {
    expect(getColorPreview("#E63946", "clasica").adjusted).toBe(true);
  });

  it("hex no válido usa el color por defecto sin avisar", () => {
    const preview = getColorPreview("#12", "minimal");
    expect(preview.base).toBe("#1F4E79");
    expect(preview.adjusted).toBe(false);
  });
});

describe("getColorPreview: acento y fondo", () => {
  it("sin acento ni fondo no avisa por ellos y conserva `adjusted` = principal", () => {
    const preview = getColorPreview("#ffd60a", "moderna");
    expect(preview.accent).toBeNull();
    expect(preview.background).toBeNull();
    expect(preview.primaryAdjusted).toBe(true);
    expect(preview.accentAdjusted).toBe(false);
    expect(preview.backgroundAdjusted).toBe(false);
    expect(preview.adjusted).toBe(true);
  });

  it("acento que se oscurece para leerse → accentAdjusted", () => {
    const preview = getColorPreview("#1F4E79", "clasica", { accent: "#e63946" });
    expect(preview.accent).toBe("#E63946");
    expect(preview.accentAdjusted).toBe(true);
    expect(preview.primaryAdjusted).toBe(false);
    expect(preview.adjusted).toBe(true);
  });

  it("acento que ya cumple → sin aviso", () => {
    expect(getColorPreview("#1F4E79", "clasica", { accent: "#7F1D1D" }).accentAdjusted).toBe(false);
  });

  it("fondo de tono medio que se aclara → backgroundAdjusted", () => {
    const preview = getColorPreview("#1F4E79", "minimal", { background: "#808080" });
    expect(preview.background).toBe("#808080");
    expect(preview.backgroundAdjusted).toBe(true);
    expect(preview.colors.surfaces?.background).toBe("#A0A0A0");
  });

  it("fondo claro que ya cumple → sin aviso (el tinte del tema oscuro no cuenta)", () => {
    const preview = getColorPreview("#1F4E79", "minimal", { background: "#FBF8F2" });
    expect(preview.backgroundAdjusted).toBe(false);
    expect(preview.adjusted).toBe(false);
  });

  it("valores no válidos = automático", () => {
    const preview = getColorPreview("#1F4E79", "moderna", { accent: "rojo", background: "#12" });
    expect(preview.accent).toBeNull();
    expect(preview.background).toBeNull();
    expect(preview.colors.surfaces).toBeNull();
  });
});
