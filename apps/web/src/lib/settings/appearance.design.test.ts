import { describe, expect, it } from "vitest";

import type { MenuColorChoices } from "@/lib/menu-colors";

import { colorPreviewForGround } from "./appearance";

/** Avisos del panel con la paleta #FFFFFF clara. Las oscuras se prueban en appearance.test.ts. */
function white(hex: string, options?: MenuColorChoices) {
  return colorPreviewForGround(hex, { tone: "light", background: "#FFFFFF" }, options);
}

describe("colorPreviewForGround: avisos de fondo", () => {
  it.each(["#777777", "#808080", "#8A8A8A"])("fondo de tono medio %s → backgroundAdjusted", (background) => {
    expect(white("#1F4E79", { background }).backgroundAdjusted).toBe(true);
  });

  it.each(["#FBF8F2", "#FFFFFF", "#000000", "#FFD60A"])("fondo %s que ya cumple → sin aviso", (background) => {
    expect(white("#1F4E79", { background }).backgroundAdjusted).toBe(false);
  });

  it("sin fondo no hay aviso de fondo", () => {
    expect(white("#1F4E79").backgroundAdjusted).toBe(false);
  });
});

describe("colorPreviewForGround: avisos de acento", () => {
  it("acento #FFD60A sobre fondo #FFFFFF → accentAdjusted", () => {
    expect(white("#1F4E79", { accent: "#FFD60A", background: "#FFFFFF" }).accentAdjusted).toBe(true);
  });

  it("acento #FFD60A sin fondo → accentAdjusted", () => {
    expect(white("#1F4E79", { accent: "#FFD60A" }).accentAdjusted).toBe(true);
  });

  it("sin acento (null) → sin aviso de acento", () => {
    expect(white("#1F4E79", { accent: null }).accentAdjusted).toBe(false);
  });

  it("acento #7F1D1D sobre #FFFFFF ya cumple → sin aviso", () => {
    expect(white("#1F4E79", { accent: "#7F1D1D", background: "#FFFFFF" }).accentAdjusted).toBe(false);
  });

  it("acento igual al fondo (#FBF8F2) → accentAdjusted", () => {
    expect(white("#1F4E79", { accent: "#FBF8F2", background: "#FBF8F2" }).accentAdjusted).toBe(true);
  });
});

describe("colorPreviewForGround: adjusted agrega los tres avisos", () => {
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
    const preview = white(primary, options);
    expect(preview.adjusted).toBe(
      preview.primaryAdjusted || preview.accentAdjusted || preview.backgroundAdjusted || preview.backgroundToned,
    );
    expect(preview.backgroundToned).toBe(false);
  });
});

describe("colorPreviewForGround: el principal no depende del acento", () => {
  it.each(["#1F4E79", "#FFD60A"])("%s: mismo primaryAdjusted con y sin acento", (primary) => {
    const plain = white(primary).primaryAdjusted;
    expect(white(primary, { accent: "#E63946" }).primaryAdjusted).toBe(plain);
    expect(white(primary, { accent: "#FFD60A" }).primaryAdjusted).toBe(plain);
  });
});

describe("colorPreviewForGround: normalización de entradas", () => {
  it("acento en minúsculas y con espacios se normaliza a #RRGGBB en mayúsculas", () => {
    expect(white("#1F4E79", { accent: " #ffd60a " }).accent).toBe("#FFD60A");
  });

  it("fondo en minúsculas se normaliza a mayúsculas", () => {
    expect(white("#1F4E79", { background: "#fbf8f2" }).background).toBe("#FBF8F2");
  });
});
