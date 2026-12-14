import { describe, expect, it } from "vitest";

import {
  contrastRatio,
  deriveMenuColors,
  menuColorStyle,
  MENU_INK,
  MENU_INK_DARK,
  mix,
  relativeLuminance,
  SHADCN_LIGHT_SURFACES,
  type MenuColors,
  type MenuTemplateGround,
} from "./menu-colors";
import { MENU_TEMPLATE_MANIFESTS } from "./public-menu/template";

/**
 * Garantías de diseño de la carta (specs/plantillas-carta-v2/spec.md §4): contraste AA contra la
 * paleta EFECTIVA de cada plantilla, con acento y fondo personalizados; fondo elegido en
 * plantillas claras y oscuras; acento; compatibilidad con las opciones vacías.
 */

const WHITE = "#FFFFFF";
const BLACK = "#000000";

/**
 * Paletas que se recorren: las de todas las plantillas implementadas (manifiestos) más las de
 * referencia de la fase 1 (marfil y negro cálido, para cubrir el tono oscuro aunque hoy no haya
 * ninguna plantilla oscura implementada), sin repetir. [etiqueta, paleta].
 */
const PALETTES: (readonly [string, MenuTemplateGround])[] = [];
for (const [label, ground] of [
  ...MENU_TEMPLATE_MANIFESTS.map((m) => [m.id, m.ground] as const),
  ["marfil", { tone: "light", background: "#F6F3EE" }] as const,
  ["negro cálido", { tone: "dark", background: "#0F0E0D" }] as const,
]) {
  if (!PALETTES.some(([, g]) => g.tone === ground.tone && g.background === ground.background)) PALETTES.push([label, ground]);
}
const LIGHT_PALETTES = PALETTES.filter(([, g]) => g.tone === "light");
const DARK_PALETTES = PALETTES.filter(([, g]) => g.tone === "dark");
const WHITE_GROUND: MenuTemplateGround = { tone: "light", background: "#FFFFFF" };

/** Niveles por canal de la rejilla determinista: 7 × 7 × 7 = 343 colores. */
const LEVELS = [0x00, 0x33, 0x66, 0x80, 0x99, 0xcc, 0xff];
const GRID: string[] = [];
for (const r of LEVELS) for (const g of LEVELS) for (const b of LEVELS) {
  GRID.push(`#${[r, g, b].map((c) => c.toString(16).padStart(2, "0")).join("")}`.toUpperCase());
}

/**
 * Tabla de garantías (spec §4.2) contra la paleta efectiva: texto ≥ 7 con la página; texto ≥ 4.5
 * con card y muted; mutedForeground ≥ 4.5 con página, card y muted; primaryText ≥ 4.5 con
 * página, card, muted y primarySoft; accentText ≥ 4.5 con página, card y muted; onPrimary ≥ 4.5; borde del principal solo si la
 * superficie se confunde con la página. Borde decorativo ≥ 1.5 en las superficies derivadas.
 */
function assertColors(c: MenuColors, label: string) {
  const s = c.surfaces;
  const grounds = [s.background, s.card, s.muted];

  expect(contrastRatio(s.foreground, s.background), `${label}: texto sobre página`).toBeGreaterThanOrEqual(7);
  for (const bg of grounds) {
    expect(contrastRatio(s.foreground, bg), `${label}: texto sobre ${bg}`).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(s.mutedForeground, bg), `${label}: mutedForeground sobre ${bg}`).toBeGreaterThanOrEqual(4.5);
  }
  // primaryText sobre página, card, muted y primarySoft; accentText sobre página, card y muted
  // (como hasta ahora: el acento no va sobre primarySoft).
  for (const bg of [...grounds, c.primarySoft]) {
    expect(contrastRatio(c.primaryText, bg), `${label}: primaryText sobre ${bg}`).toBeGreaterThanOrEqual(4.5);
  }
  for (const bg of grounds) {
    expect(contrastRatio(c.accentText, bg), `${label}: accentText sobre ${bg}`).toBeGreaterThanOrEqual(4.5);
  }
  expect(contrastRatio(c.primary, c.onPrimary), `${label}: onPrimary sobre primary`).toBeGreaterThanOrEqual(4.5);

  if (contrastRatio(c.primary, s.background) < 3) {
    expect(c.primaryBorder, `${label}: borde del principal`).toBe(c.primaryText);
  } else {
    expect(c.primaryBorder, `${label}: sin borde`).toBe("transparent");
  }

  // Los tokens de shadcn (borde 1.26:1) son la excepción documentada: el aspecto de siempre.
  if (s.border !== SHADCN_LIGHT_SURFACES.border) {
    expect(contrastRatio(s.border, s.background), `${label}: borde sobre página`).toBeGreaterThanOrEqual(1.5);
    expect(contrastRatio(s.border, s.card), `${label}: borde sobre card`).toBeGreaterThanOrEqual(1.5);
  }
}

describe("criterio 4: principal, acento y fondo con AA en cada plantilla", () => {
  const PRIMARIES = ["#1F4E79", "#FFD60A", "#FFFFFF", "#000000", "#808080"];
  const BACKGROUNDS = ["#FFFFFF", "#000000", "#777777", "#808080", "#8A8A8A", "#FFD60A", "#FFFF00", "#FBF8F2", "#1C1A17"];

  describe.each(PALETTES)("paleta %s", (template, ground) => {
    it.each(PRIMARIES.map((p) => [p] as const))("principal %s: sin acento ni fondo", (primary) => {
      assertColors(deriveMenuColors(primary, { ground }), `${template}/${primary}`);
    });

    it.each(BACKGROUNDS.map((bg) => [bg] as const))("fondo %s con varios principales y acentos", (background) => {
      for (const primary of PRIMARIES) {
        assertColors(deriveMenuColors(primary, { ground, accent: background, background }), `${primary}/${background}/acento=fondo`);
        assertColors(deriveMenuColors(primary, { ground, accent: primary, background }), `${primary}/${background}/acento=principal`);
        assertColors(deriveMenuColors(background, { ground, background }), `${background}/principal=fondo`);
      }
    });
  });
});

describe("barrido determinista en rejilla (343 fondos × principales × acentos × plantillas)", () => {
  it("todas las combinaciones cumplen AA", () => {
    const started = Date.now();
    for (const [template, ground] of PALETTES) {
      for (const background of GRID) {
        for (const primary of ["#1F4E79", "#FFD60A", "#808080"]) {
          for (const accent of [null, background, "#FFD60A"]) {
            assertColors(
              deriveMenuColors(primary, { ground, accent, background }),
              `grid ${template} ${primary}/${background}/acento=${accent}`,
            );
          }
        }
      }
    }
    expect(Date.now() - started).toBeLessThan(10_000);
  });

  it("sin fondo, los 343 colores como principal y acento en cada plantilla", () => {
    for (const [template, ground] of PALETTES) {
      for (const color of GRID) {
        assertColors(deriveMenuColors(color, { ground, accent: color }), `grid ${template} ${color}`);
      }
    }
  });
});

describe("fondo elegido en una plantilla clara", () => {
  describe.each(LIGHT_PALETTES)("%s", (_label, ground) => {
    it("#FFFFFF se respeta tal cual con tinta oscura", () => {
      const c = deriveMenuColors("#1F4E79", { ground, background: "#FFFFFF" });
      expect(c.surfaces.background).toBe("#FFFFFF");
      expect(c.surfaces.foreground).toBe(MENU_INK);
      expect(c.tone).toBe("light");
    });

    it("#000000 se respeta tal cual con tinta clara (la página queda oscura)", () => {
      const c = deriveMenuColors("#1F4E79", { ground, background: "#000000" });
      expect(c.surfaces.background).toBe("#000000");
      expect(c.surfaces.foreground).toBe(MENU_INK_DARK);
      expect(c.tone).toBe("dark");
    });

    it("amarillo saturado (#FFD60A) se respeta con tinta oscura", () => {
      const c = deriveMenuColors("#1F4E79", { ground, background: "#FFD60A" });
      expect(c.surfaces.background).toBe("#FFD60A");
      expect(c.surfaces.foreground).toBe(MENU_INK);
    });

    it.each(["#777777", "#808080", "#8A8A8A"])(
      "gris medio %s: se mueve al extremo de su tinta hasta 7:1 (primer paso del 5 %%)",
      (chosen) => {
        const { surfaces, tone } = deriveMenuColors("#1F4E79", { ground, background: chosen });
        const foreground = surfaces.foreground;
        expect(surfaces.background).not.toBe(chosen);
        expect(contrastRatio(foreground, surfaces.background)).toBeGreaterThanOrEqual(7);

        // Se mueve hacia el extremo de su tinta: claro con tinta oscura, oscuro con tinta clara.
        if (foreground === MENU_INK) {
          expect(tone).toBe("light");
          expect(relativeLuminance(surfaces.background)).toBeGreaterThan(relativeLuminance(chosen));
        } else {
          expect(foreground).toBe(MENU_INK_DARK);
          expect(tone).toBe("dark");
          expect(relativeLuminance(surfaces.background)).toBeLessThan(relativeLuminance(chosen));
        }

        // Es el primer paso del 5 % (0 = el color elegido) que alcanza 7:1 con la tinta.
        const extreme = foreground === MENU_INK ? WHITE : BLACK;
        let firstPassing = -1;
        for (let k = 0; k <= 20; k++) {
          if (contrastRatio(mix(chosen, extreme, k * 0.05), foreground) >= 7) {
            firstPassing = k;
            break;
          }
        }
        expect(firstPassing).toBeGreaterThanOrEqual(1);
        expect(surfaces.background).toBe(mix(chosen, extreme, firstPassing * 0.05));
      },
    );
  });
});

describe("fondo elegido en una plantilla oscura (D5: la plantilla sigue oscura)", () => {
  describe.each(DARK_PALETTES)("%s", (_label, ground) => {
    it.each(["#FFFFFF", "#FBF8F2", "#FFD60A", "#777777", "#808080", "#8A8A8A"])(
      "%s se tiñe hacia la página oscura (mix 88 %%)",
      (chosen) => {
        const c = deriveMenuColors("#1F4E79", { ground, background: chosen });
        expect(c.surfaces.foreground).toBe(MENU_INK_DARK);
        expect(c.surfaces.background).toBe(mix(chosen, "#0A0A0A", 0.88));
        expect(c.tone).toBe("dark");
      },
    );

    it.each(["#000000", "#0A0A0A", "#1C1A17"])("%s ya es oscuro y se usa tal cual", (chosen) => {
      const c = deriveMenuColors("#1F4E79", { ground, background: chosen });
      expect(c.surfaces.foreground).toBe(MENU_INK_DARK);
      expect(c.surfaces.background).toBe(chosen);
    });

    it("sobre la rejilla: tal cual si llega a 12:1 con #FAFAFA; si no, tinte 88 %; siempre oscura", () => {
      for (const background of GRID) {
        const c = deriveMenuColors("#1F4E79", { ground, background });
        expect(c.tone, `grid ${background}`).toBe("dark");
        expect(c.surfaces.foreground, `grid ${background}`).toBe(MENU_INK_DARK);
        const expected =
          contrastRatio(background, MENU_INK_DARK) >= 12 ? background : mix(background, "#0A0A0A", 0.88);
        expect(c.surfaces.background, `grid ${background}`).toBe(expected);
      }
    });
  });
});

describe("acento", () => {
  describe.each(PALETTES)("%s", (_label, ground) => {
    it.each(["#1F4E79", "#FFD60A", "#E63946"])("acento igual al principal %s: hasCustomAccent y accentText = primaryText", (primary) => {
      const c = deriveMenuColors(primary, { ground, accent: primary });
      expect(c.hasCustomAccent).toBe(true);
      expect(c.accentText).toBe(c.primaryText);
      expect(menuColorStyle(c)).toHaveProperty("--menu-accent-text");
    });

    it.each([null, "rojo", "#FFF"])("acento %s = automático: hasCustomAccent false y accentText = primaryText", (accent) => {
      const c = deriveMenuColors("#1F4E79", { ground, accent });
      expect(c.hasCustomAccent).toBe(false);
      expect(c.accentText).toBe(c.primaryText);
      expect(menuColorStyle(c)).not.toHaveProperty("--menu-accent-text");
    });
  });

  it("acento igual al fondo (#FBF8F2 sobre #FBF8F2) en plantilla clara: se corrige y cumple 4.5:1", () => {
    const c = deriveMenuColors("#1F4E79", { ground: WHITE_GROUND, accent: "#FBF8F2", background: "#FBF8F2" });
    expect(c.accentText).not.toBe("#FBF8F2");
    assertColors(c, "acento=fondo #FBF8F2");
  });
});

describe("principal igual al fondo", () => {
  it.each(PALETTES.flatMap(([label, ground]) => ["#FBF8F2", "#1C1A17"].map((color) => [label, color, ground] as const)))(
    "%s %s: el borde aparece solo si la superficie se confunde con la página",
    (_label, color, ground) => {
      const c = deriveMenuColors(color, { ground, background: color });
      const page = c.surfaces.background;
      if (contrastRatio(c.primary, page) < 3) {
        expect(c.primaryBorder).toBe(c.primaryText);
        expect(contrastRatio(c.primaryBorder, page)).toBeGreaterThanOrEqual(4.5);
      } else {
        expect(c.primaryBorder).toBe("transparent");
      }
    },
  );

  it("en plantilla clara con el color tal cual, el borde es el texto (no transparent)", () => {
    for (const color of ["#FBF8F2", "#1C1A17"]) {
      const c = deriveMenuColors(color, { ground: WHITE_GROUND, background: color });
      expect(contrastRatio(c.primary, c.surfaces.background)).toBeLessThan(3);
      expect(c.primaryBorder).toBe(c.primaryText);
    }
  });
});

describe("compatibilidad: opciones vacías = automático", () => {
  const PRIMARIES = ["#1F4E79", "#FFD60A", "#000000", "#FFFFFF"];

  it.each(PALETTES.flatMap(([label, ground]) => PRIMARIES.map((p) => [label, p, ground] as const)))(
    "%s %s: undefined, null y vacías dan el mismo resultado que sin opciones",
    (_label, primary, ground) => {
      const plain = deriveMenuColors(primary, { ground });
      expect(deriveMenuColors(primary, { ground, accent: undefined, background: undefined })).toEqual(plain);
      expect(deriveMenuColors(primary, { ground, accent: null, background: null })).toEqual(plain);
      expect(deriveMenuColors(primary, { ground, accent: "  ", background: "" })).toEqual(plain);
    },
  );
});

describe("menuColorStyle: variables según las opciones", () => {
  const BG_NAMES = ["--menu-bg", "--menu-fg", "--menu-card", "--menu-muted", "--menu-muted-fg", "--menu-border"];

  it.each(PALETTES)("%s: las seis de fondo siempre, con los valores de la paleta efectiva", (_label, ground) => {
    for (const background of [null, "#FBF8F2", "#1C1A17"]) {
      const c = deriveMenuColors("#1F4E79", { ground, background });
      const style = menuColorStyle(c);
      for (const name of BG_NAMES) expect(style, name).toHaveProperty(name);
      expect(style["--menu-bg"]).toBe(c.surfaces.background);
      expect(style["--menu-muted-fg"]).toBe(c.surfaces.mutedForeground);
    }
  });
});
