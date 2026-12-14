import { describe, expect, it } from "vitest";

import { DEFAULT_PRIMARY } from "@/lib/menu-colors";
import { MENU_TEMPLATE_IDS, MENU_TEMPLATE_MANIFESTS } from "@/lib/public-menu/template";

import {
  autoFontLine,
  changeSummary,
  comingSoonBarText,
  designPatch,
  designValuesFrom,
  FONT_NAMES,
  FONT_OPTIONS,
  isDesignDirty,
  joinWithAnd,
  previewSummary,
  shownFont,
  TEMPLATE_NAMES,
  type DesignValues,
} from "./draft";

/* Sin ids de plantilla fijos: el test no depende de qué plantillas haya implementadas. */
const FIRST = MENU_TEMPLATE_IDS[0]!;
const OTHER = "otra-plantilla";

const saved: DesignValues = {
  template: FIRST,
  primary: "#1F4E79",
  accent: null,
  background: null,
  font: null,
};

describe("designValuesFrom", () => {
  it("normaliza colores y tipografía (inválidos → automático)", () => {
    expect(
      designValuesFrom({
        template_id: OTHER,
        primary_color: "#c2410c",
        accent_color: "#e63946",
        background_color: "nope",
        font_family: "rounded",
      }),
    ).toEqual({ template: OTHER, primary: "#C2410C", accent: "#E63946", background: null, font: "rounded" });
  });

  it("primario no válido → el color por defecto", () => {
    expect(
      designValuesFrom({ template_id: FIRST, primary_color: "", accent_color: null, background_color: null, font_family: null })
        .primary,
    ).toBe(DEFAULT_PRIMARY);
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
    expect(designPatch({ ...saved, template: OTHER, primary: "#0E6B58" }, saved, { includeTemplate: true })).toEqual({
      template_id: OTHER,
      primary_color: "#0E6B58",
    });
  });

  it("sin catálogo de plantillas no envía template_id", () => {
    expect(designPatch({ ...saved, template: OTHER }, saved, { includeTemplate: false })).toEqual({});
  });
});

describe("isDesignDirty", () => {
  it("cualquier campo cambiado", () => {
    expect(isDesignDirty(saved, saved, { includeTemplate: true })).toBe(false);
    expect(isDesignDirty({ ...saved, font: "sans" }, saved, { includeTemplate: true })).toBe(true);
    expect(isDesignDirty({ ...saved, template: OTHER }, saved, { includeTemplate: false })).toBe(false);
  });
});

describe("changeSummary", () => {
  const opts = { includeTemplate: true };

  it("sin cambios → null", () => {
    expect(changeSummary(saved, saved, opts)).toBeNull();
  });

  it("plantilla y color (los tres colores cuentan como uno)", () => {
    expect(changeSummary({ ...saved, template: OTHER, primary: "#7A1F2B", accent: "#123456" }, saved, opts)).toBe(
      "Has cambiado la plantilla y el color. Tus clientes aún ven el diseño anterior.",
    );
  });

  it("solo la letra", () => {
    expect(changeSummary({ ...saved, font: "rounded" }, saved, opts)).toBe(
      "Has cambiado la letra de los títulos. Tus clientes aún ven el diseño anterior.",
    );
  });

  it("todo", () => {
    expect(changeSummary({ ...saved, template: OTHER, background: "#FFFFFF", font: "sans" }, saved, opts)).toBe(
      "Has cambiado la plantilla, el color y la letra de los títulos. Tus clientes aún ven el diseño anterior.",
    );
  });
});

describe("joinWithAnd", () => {
  it("une en castellano", () => {
    expect(joinWithAnd([])).toBe("");
    expect(joinWithAnd(["a"])).toBe("a");
    expect(joinWithAnd(["a", "b"])).toBe("a y b");
    expect(joinWithAnd(["a", "b", "c"])).toBe("a, b y c");
  });
});

describe("letra de los títulos", () => {
  it("tres opciones: Clásica, Moderna y Redondeada (D7)", () => {
    expect(FONT_OPTIONS).toEqual([
      { value: "serif", name: "Clásica" },
      { value: "sans", name: "Moderna" },
      { value: "rounded", name: "Redondeada" },
    ]);
  });

  it("en automático se marca la de la plantilla", () => {
    for (const m of MENU_TEMPLATE_MANIFESTS) {
      expect(shownFont(null, m.id)).toBe(m.headingFont);
      expect(shownFont("rounded", m.id)).toBe("rounded");
    }
  });

  it("línea de automático", () => {
    for (const m of MENU_TEMPLATE_MANIFESTS) {
      expect(autoFontLine(m.id, m.name)).toBe(`Automático: la letra de ${m.name} (${FONT_NAMES[m.headingFont]}).`);
    }
  });
});

describe("TEMPLATE_NAMES", () => {
  it("nombra cada plantilla implementada con el nombre de su manifiesto", () => {
    expect(Object.keys(TEMPLATE_NAMES).sort()).toEqual(MENU_TEMPLATE_MANIFESTS.map((m) => m.id).sort());
    for (const m of MENU_TEMPLATE_MANIFESTS) expect(TEMPLATE_NAMES[m.id]).toBe(m.name);
  });
});

describe("previewSummary", () => {
  it("describe el borrador", () => {
    expect(
      previewSummary({
        templateName: "Noche",
        primary: "#1F4E79",
        accent: null,
        background: "#FBF7EF",
        font: "rounded",
        hasLogo: true,
      }),
    ).toBe(
      ": plantilla Noche, color del local #1F4E79, acento automático, fondo #FBF7EF, letra Redondeada, con logo. Es tu carta con los cambios sin guardar, dentro de un móvil.",
    );
  });

  it("letra automática", () => {
    expect(
      previewSummary({ templateName: "Noche", primary: "#1F4E79", accent: null, background: null, font: null, hasLogo: false }),
    ).toContain("letra la de la plantilla.");
  });
});

describe("comingSoonBarText", () => {
  it("dice qué se está viendo y qué siguen viendo los clientes", () => {
    expect(comingSoonBarText("Pizarra", "Mantel")).toBe(
      "Estás viendo Pizarra. Aún no se puede aplicar: tus clientes siguen viendo Mantel.",
    );
  });
});
