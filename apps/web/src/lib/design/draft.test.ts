import { describe, expect, it } from "vitest";

import {
  autoFontLine,
  designPatch,
  designValuesFrom,
  fontChoiceOf,
  fontFromChoice,
  isDesignDirty,
  previewSummary,
  type DesignValues,
} from "./draft";

const saved: DesignValues = {
  template: "clasica",
  primary: "#1F4E79",
  accent: null,
  background: null,
  font: null,
};

describe("designValuesFrom", () => {
  it("normaliza colores y tipografía (inválidos → automático)", () => {
    expect(
      designValuesFrom({
        template_id: "moderna",
        primary_color: "#c2410c",
        accent_color: "#e63946",
        background_color: "nope",
        font_family: "rounded",
      }),
    ).toEqual({ template: "moderna", primary: "#C2410C", accent: "#E63946", background: null, font: "rounded" });
  });

  it("primario no válido → el color por defecto", () => {
    expect(
      designValuesFrom({ template_id: "clasica", primary_color: "", accent_color: null, background_color: null, font_family: null })
        .primary,
    ).toBe("#1F4E79");
  });
});

describe("designPatch", () => {
  it("sin cambios → vacío", () => {
    expect(designPatch(saved, saved, { includeTemplate: true })).toEqual({});
  });

  it("solo lo cambiado; automático como null", () => {
    const from: DesignValues = { ...saved, accent: "#E63946", background: "#FBF7EF", font: "serif" };
    expect(designPatch(saved, from, { includeTemplate: true })).toEqual({
      accent_color: null,
      background_color: null,
      font_family: null,
    });
    expect(designPatch({ ...saved, template: "minimal", primary: "#0E6B58" }, saved, { includeTemplate: true })).toEqual({
      template_id: "minimal",
      primary_color: "#0E6B58",
    });
  });

  it("sin catálogo de plantillas no envía template_id", () => {
    expect(designPatch({ ...saved, template: "minimal" }, saved, { includeTemplate: false })).toEqual({});
  });
});

describe("isDesignDirty", () => {
  it("cuenta el logo del borrador", () => {
    expect(isDesignDirty(saved, saved, { kind: "keep" }, { includeTemplate: true })).toBe(false);
    expect(isDesignDirty(saved, saved, { kind: "remove" }, { includeTemplate: true })).toBe(true);
    expect(isDesignDirty({ ...saved, font: "sans" }, saved, { kind: "keep" }, { includeTemplate: true })).toBe(true);
  });
});

describe("tipografía", () => {
  it("auto ↔ null", () => {
    expect(fontChoiceOf(null)).toBe("auto");
    expect(fontChoiceOf("serif")).toBe("serif");
    expect(fontFromChoice("auto")).toBeNull();
    expect(fontFromChoice("rounded")).toBe("rounded");
    expect(fontFromChoice("comic")).toBeNull();
  });

  it("línea de «Según la plantilla»", () => {
    expect(autoFontLine("clasica", "Clásica")).toBe("Ahora: Serif (Clásica)");
    expect(autoFontLine("moderna", "Moderna")).toBe("Ahora: Sans (Moderna)");
    expect(autoFontLine("minimal", "Minimal")).toBe("Ahora: Sans (Minimal)");
  });
});

describe("previewSummary", () => {
  it("describe el borrador", () => {
    expect(
      previewSummary({
        templateName: "Moderna",
        primary: "#1F4E79",
        accent: null,
        background: "#FBF7EF",
        font: "rounded",
        theme: "dark",
        hasLogo: true,
      }),
    ).toBe(
      ": plantilla Moderna, color principal #1F4E79, acento automático, fondo #FBF7EF, tipografía Redondeada, tema oscuro, con logo. Es una muestra; la carta real usa tus categorías y platos.",
    );
  });
});
