import { describe, expect, it } from "vitest";

import { getColorPreview } from "./appearance";

/** Avisos de la vista previa del panel con plantilla "clasica" (el aviso no depende de la plantilla). */
const TEMPLATE = "clasica" as const;

describe("getColorPreview: avisos de fondo", () => {
  it.each(["#777777", "#808080", "#8A8A8A"])("fondo de tono medio %s → backgroundAdjusted", (background) => {
    expect(getColorPreview("#1F4E79", TEMPLATE, { background }).backgroundAdjusted).toBe(true);
  });

  it.each(["#FBF8F2", "#FFFFFF", "#000000", "#FFD60A"])("fondo %s que ya cumple → sin aviso", (background) => {
    expect(getColorPreview("#1F4E79", TEMPLATE, { background }).backgroundAdjusted).toBe(false);
  });

  it("sin fondo no hay aviso de fondo", () => {
    expect(getColorPreview("#1F4E79", TEMPLATE).backgroundAdjusted).toBe(false);
  });
});

describe("getColorPreview: avisos de acento", () => {
  it("acento #FFD60A sobre fondo #FFFFFF → accentAdjusted", () => {
    expect(getColorPreview("#1F4E79", TEMPLATE, { accent: "#FFD60A", background: "#FFFFFF" }).accentAdjusted).toBe(true);
  });

  it("acento #FFD60A sin fondo → accentAdjusted", () => {
    expect(getColorPreview("#1F4E79", TEMPLATE, { accent: "#FFD60A" }).accentAdjusted).toBe(true);
  });

  it("sin acento (null) → sin aviso de acento", () => {
    expect(getColorPreview("#1F4E79", TEMPLATE, { accent: null }).accentAdjusted).toBe(false);
  });

  it("acento #7F1D1D sobre #FFFFFF ya cumple → sin aviso", () => {
    expect(getColorPreview("#1F4E79", TEMPLATE, { accent: "#7F1D1D", background: "#FFFFFF" }).accentAdjusted).toBe(false);
  });

  it("acento igual al fondo (#FBF8F2) → accentAdjusted", () => {
    expect(getColorPreview("#1F4E79", TEMPLATE, { accent: "#FBF8F2", background: "#FBF8F2" }).accentAdjusted).toBe(true);
  });
});

describe("getColorPreview: adjusted agrega los tres avisos", () => {
  const cases: [string, { accent?: string | null; background?: string | null }][] = [
    ["#1F4E79", {}],
    ["#FFD60A", {}],
    ["#1F4E79", { accent: "#FFD60A" }],
    ["#1F4E79", { background: "#808080" }],
    ["#1F4E79", { accent: "#7F1D1D", background: "#FBF8F2" }],
    ["#FFD60A", { accent: "#FBF8F2", background: "#FBF8F2" }],
    ["#1F4E79", { accent: "#1F4E79", background: "#FFFFFF" }],
    ["#FFFFFF", { accent: null, background: "#000000" }],
  ];

  it.each(cases)("principal %s con %j", (primary, options) => {
    const preview = getColorPreview(primary, TEMPLATE, options);
    expect(preview.adjusted).toBe(
      preview.primaryAdjusted || preview.accentAdjusted || preview.backgroundAdjusted,
    );
  });
});

describe("getColorPreview: el principal no depende del acento", () => {
  it.each(["#1F4E79", "#FFD60A"])("%s: mismo primaryAdjusted con y sin acento", (primary) => {
    const plain = getColorPreview(primary, TEMPLATE).primaryAdjusted;
    expect(getColorPreview(primary, TEMPLATE, { accent: "#E63946" }).primaryAdjusted).toBe(plain);
    expect(getColorPreview(primary, TEMPLATE, { accent: "#FFD60A" }).primaryAdjusted).toBe(plain);
  });
});

describe("getColorPreview: normalización de entradas", () => {
  it("acento en minúsculas y con espacios se normaliza a #RRGGBB en mayúsculas", () => {
    expect(getColorPreview("#1F4E79", TEMPLATE, { accent: " #ffd60a " }).accent).toBe("#FFD60A");
  });

  it("fondo en minúsculas se normaliza a mayúsculas", () => {
    expect(getColorPreview("#1F4E79", TEMPLATE, { background: "#fbf8f2" }).background).toBe("#FBF8F2");
  });
});
