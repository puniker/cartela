import { describe, expect, it } from "vitest";

import {
  contrastRatio,
  DEFAULT_PRIMARY,
  deriveMenuColors,
  menuBodyCss,
  menuBodyKey,
  menuColorAttributes,
  menuColorStyle,
  MENU_INK,
  MENU_INK_DARK,
  mix,
  normalizeHex,
  relativeLuminance,
  SHADCN_LIGHT_SURFACES,
  type MenuColors,
  type MenuTemplateGround,
} from "./menu-colors";
import { MENU_TEMPLATE_MANIFESTS } from "./public-menu/template";

/*
 * Algoritmo de color con la paleta fija de cada plantilla (specs/plantillas-carta-v2/spec.md §4).
 * Las garantías de diseño exhaustivas (rejilla, fondos y acentos) están en menu-colors.design.test.ts.
 */

/** Paletas concretas que se prueban con valores exactos (las de las plantillas de la fase 1). */
const WHITE: MenuTemplateGround = { tone: "light", background: "#FFFFFF" };
const IVORY: MenuTemplateGround = { tone: "light", background: "#F6F3EE" };
const DARK: MenuTemplateGround = { tone: "dark", background: "#0F0E0D" };

/** [id, paleta] de cada plantilla implementada. */
const MANIFEST_GROUNDS: (readonly [string, MenuTemplateGround])[] = MENU_TEMPLATE_MANIFESTS.map((m) => [m.id, m.ground] as const);
/** Plantillas con paleta #FFFFFF clara (las que reproducen los tokens de shadcn). */
const WHITE_TEMPLATES = MANIFEST_GROUNDS.filter(([, g]) => g.tone === "light" && g.background === "#FFFFFF");
/**
 * Paletas con las que se comprueban las garantías: las de los manifiestos más las de referencia
 * (marfil y negro cálido: cubren el tono oscuro aunque hoy no haya plantilla oscura), sin repetir.
 */
const TEMPLATES: (readonly [string, MenuTemplateGround])[] = [];
for (const [label, ground] of [...MANIFEST_GROUNDS, ["marfil", IVORY] as const, ["negro cálido", DARK] as const]) {
  if (!TEMPLATES.some(([, g]) => g.tone === ground.tone && g.background === ground.background)) TEMPLATES.push([label, ground]);
}

/** Generador pseudoaleatorio determinista (mulberry32) para que el test sea reproducible. */
function rng(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hex(n: number): string {
  return "#" + n.toString(16).padStart(6, "0").toUpperCase();
}

const EDGE_CASES = [
  "#000000",
  "#FFFFFF",
  "#808080",
  "#777777",
  "#FFD60A",
  "#E63946",
  "#2A9D8F",
  "#1F4E79",
  "#FF0000",
  "#00FF00",
  "#0000FF",
  "#FFFF00",
  "#00FFFF",
  "#FF00FF",
  "#F6F5F2",
  "#FBF8F2",
  "#1C1A17",
  "#0F0E0D",
  "#F6F3EE",
];

const random = rng(20261112);
const RANDOM_COLORS = Array.from({ length: 2000 }, () => hex(Math.floor(random() * 0x1000000)));

/** Garantías AA del juego contra su paleta efectiva (spec §4.2). */
function assertGuarantees(c: MenuColors, label: string) {
  const s = c.surfaces;
  const grounds = [s.background, s.card, s.muted];
  // primaryText sobre página, card, muted y primarySoft; accentText sobre página, card y muted
  // (como hasta ahora: el acento no va sobre primarySoft).
  for (const bg of [...grounds, c.primarySoft]) {
    expect(contrastRatio(c.primaryText, bg), `${label}: primaryText sobre ${bg}`).toBeGreaterThanOrEqual(4.5);
  }
  for (const bg of grounds) {
    expect(contrastRatio(c.accentText, bg), `${label}: accentText sobre ${bg}`).toBeGreaterThanOrEqual(4.5);
  }
  for (const bg of grounds) {
    expect(contrastRatio(s.mutedForeground, bg), `${label}: mutedForeground sobre ${bg}`).toBeGreaterThanOrEqual(4.5);
  }
  expect(contrastRatio(s.foreground, s.background), `${label}: texto sobre página`).toBeGreaterThanOrEqual(7);
  expect(contrastRatio(c.primary, c.onPrimary), `${label}: onPrimary`).toBeGreaterThanOrEqual(4.5);
  if (contrastRatio(c.primary, s.background) < 3) {
    expect(c.primaryBorder, `${label}: borde`).toBe(c.primaryText);
  } else {
    expect(c.primaryBorder, `${label}: sin borde`).toBe("transparent");
  }
  expect(c.tone, `${label}: tono`).toBe(s.foreground === MENU_INK_DARK ? "dark" : "light");
}

describe("utilidades de color", () => {
  it("luminancia relativa de blanco y negro", () => {
    expect(relativeLuminance("#FFFFFF")).toBeCloseTo(1, 5);
    expect(relativeLuminance("#000000")).toBeCloseTo(0, 5);
  });

  it("contraste blanco/negro es 21:1 y es simétrico", () => {
    expect(contrastRatio("#FFFFFF", "#000000")).toBeCloseTo(21, 5);
    expect(contrastRatio("#1F4E79", "#FFFFFF")).toBeCloseTo(contrastRatio("#FFFFFF", "#1F4E79"), 10);
  });

  it("mix devuelve los extremos con t = 0 y t = 1", () => {
    expect(mix("#123456", "#FFFFFF", 0)).toBe("#123456");
    expect(mix("#123456", "#FFFFFF", 1)).toBe("#FFFFFF");
    expect(mix("#000000", "#FFFFFF", 0.5)).toBe("#808080");
  });

  it("normalizeHex acepta #RRGGBB y cae al color por defecto en lo demás", () => {
    expect(normalizeHex("#abcdef")).toBe("#ABCDEF");
    expect(normalizeHex("  #abcdef ")).toBe("#ABCDEF");
    expect(normalizeHex("#abc")).toBe(DEFAULT_PRIMARY);
    expect(normalizeHex("red")).toBe(DEFAULT_PRIMARY);
    expect(normalizeHex("")).toBe(DEFAULT_PRIMARY);
    expect(normalizeHex(null)).toBe(DEFAULT_PRIMARY);
    expect(normalizeHex(undefined)).toBe(DEFAULT_PRIMARY);
  });
});

describe("paleta base de cada plantilla (spec §4.1)", () => {
  it.each(MANIFEST_GROUNDS)("%s sin fondo elegido: la página es el fondo de la plantilla y el tono el suyo", (_id, ground) => {
    const c = deriveMenuColors("#1F4E79", { ground });
    expect(c.surfaces.background).toBe(ground.background);
    expect(c.tone).toBe(ground.tone);
    expect(c.surfaces.foreground).toBe(ground.tone === "dark" ? MENU_INK_DARK : MENU_INK);
  });

  it("paleta con fondo no válido → #FFFFFF (la red; los manifiestos se prueban)", () => {
    expect(deriveMenuColors("#1F4E79", { ground: { tone: "light", background: "blanco" } })).toEqual(
      deriveMenuColors("#1F4E79", { ground: WHITE }),
    );
  });
});

describe("paleta #FFFFFF sin fondo propio = tokens claros de shadcn (como antes en claro)", () => {
  it("#FFFFFF", () => {
    expect(deriveMenuColors("#1F4E79", { ground: WHITE }).surfaces).toEqual({
      background: "#FFFFFF",
      foreground: "#0A0A0A",
      card: "#FFFFFF",
      muted: "#F5F5F5",
      mutedForeground: "#6D6D6D",
      border: "#E5E5E5",
    });
    expect(SHADCN_LIGHT_SURFACES).toEqual(deriveMenuColors("#1F4E79", { ground: WHITE }).surfaces);
  });

  it("todas las plantillas de paleta #FFFFFF dan exactamente el mismo resultado", () => {
    expect(WHITE_TEMPLATES.length).toBeGreaterThan(0);
    for (const color of EDGE_CASES) {
      const white = deriveMenuColors(color, { ground: WHITE });
      for (const [, ground] of WHITE_TEMPLATES) {
        expect(deriveMenuColors(color, { ground })).toEqual(white);
        expect(deriveMenuColors(color, { ground, accent: null, background: null })).toEqual(white);
      }
    }
  });

  it.each([
    // [elegido, primary, onPrimary, primaryText, primaryBorder]: los mismos valores que el tema claro de antes.
    ["#1F4E79", "#1F4E79", "#FFFFFF", "#1F4E79", "transparent"],
    ["#FFD60A", "#FFD60A", MENU_INK, "#806B05", "#806B05"],
    ["#E63946", "#E63946", MENU_INK, "#C4303C", "transparent"],
    ["#2A9D8F", "#2A9D8F", MENU_INK, "#20766B", "transparent"],
    ["#FFFFFF", "#FFFFFF", MENU_INK, "#666666", "#666666"],
    ["#000000", "#000000", "#FFFFFF", "#000000", "transparent"],
  ])("ejemplo %s", (input, primary, onPrimary, primaryText, primaryBorder) => {
    const c = deriveMenuColors(input, { ground: WHITE });
    expect(c).toMatchObject({ primary, onPrimary, primaryText, primaryBorder, tone: "light" });
  });
});

describe("paleta oscura (#0F0E0D)", () => {
  it.each([
    // [elegido, primary, onPrimary, primaryText, primaryBorder]
    ["#1F4E79", "#1F4E79", "#FFFFFF", "#7995AF", "#7995AF"], // se aclara el texto y lleva borde
    ["#FFFFFF", "#FFFFFF", MENU_INK, "#FFFFFF", "transparent"], // muy claro: ya contrasta
    ["#FFD60A", "#FFD60A", MENU_INK, "#FFD60A", "transparent"], // amarillo: se respeta tal cual
  ])("ejemplo %s", (input, primary, onPrimary, primaryText, primaryBorder) => {
    const c = deriveMenuColors(input, { ground: DARK });
    expect(c).toMatchObject({ primary, onPrimary, primaryText, primaryBorder, tone: "dark" });
    assertGuarantees(c, input);
  });

  it("superficies derivadas del negro cálido: card y muted más claros, texto claro", () => {
    const { surfaces } = deriveMenuColors("#1F4E79", { ground: DARK });
    expect(surfaces.foreground).toBe(MENU_INK_DARK);
    expect(relativeLuminance(surfaces.card)).toBeGreaterThan(relativeLuminance(surfaces.background));
    expect(relativeLuminance(surfaces.muted)).toBeGreaterThan(relativeLuminance(surfaces.card));
  });
});

describe("garantías AA con la paleta de cada plantilla", () => {
  for (const [template, ground] of TEMPLATES) {
    it(`${template}: casos límite sin y con acento y fondo`, () => {
      for (const color of EDGE_CASES) {
        assertGuarantees(deriveMenuColors(color, { ground }), `${template} ${color}`);
        assertGuarantees(deriveMenuColors(color, { ground, accent: color }), `${template} ${color} acento`);
        assertGuarantees(deriveMenuColors(color, { ground, background: color }), `${template} ${color} fondo`);
      }
    });

    it(`${template}: 2000 colores aleatorios`, () => {
      for (const color of RANDOM_COLORS) assertGuarantees(deriveMenuColors(color, { ground }), `${template} ${color}`);
    });

    it(`${template}: 1000 combinaciones aleatorias de principal, acento y fondo`, () => {
      const pick = rng(template.length * 7919);
      const next = () => hex(Math.floor(pick() * 0x1000000));
      for (let i = 0; i < 1000; i++) {
        const [primary, accent, background] = [next(), next(), next()];
        assertGuarantees(
          deriveMenuColors(primary, { ground, accent, background }),
          `${template} ${primary}/${accent}/${background}`,
        );
      }
    });
  }
});

describe("fondo elegido según el tono de la plantilla (spec §4.2 y D5)", () => {
  it("plantilla clara + fondo claro: se usa tal cual", () => {
    const c = deriveMenuColors("#1F4E79", { ground: WHITE, background: "#fbf8f2" });
    expect(c.surfaces).toMatchObject({ background: "#FBF8F2", foreground: MENU_INK });
    expect(c.tone).toBe("light");
    expect(c.primaryText).toBe("#1F4E79");
  });

  it("plantilla clara + fondo oscuro: la página queda oscura (tono dark)", () => {
    const c = deriveMenuColors("#1F4E79", { ground: IVORY, background: "#1C1A17" });
    expect(c.surfaces).toMatchObject({ background: "#1C1A17", foreground: MENU_INK_DARK });
    expect(c.tone).toBe("dark");
    // Sobre fondo oscuro el texto del color principal se aclara.
    expect(relativeLuminance(c.primaryText)).toBeGreaterThan(relativeLuminance("#1F4E79"));
    assertGuarantees(c, "marfil/#1C1A17");
  });

  it("plantilla oscura + fondo claro: su tinte oscuro (88 %); la plantilla sigue oscura", () => {
    const c = deriveMenuColors("#1F4E79", { ground: DARK, background: "#FBF8F2" });
    expect(c.surfaces).toMatchObject({ background: mix("#FBF8F2", "#0A0A0A", 0.88), foreground: MENU_INK_DARK });
    expect(c.surfaces.background).toBe("#272726");
    expect(c.tone).toBe("dark");
  });

  it("plantilla oscura + fondo oscuro: se usa tal cual", () => {
    const c = deriveMenuColors("#1F4E79", { ground: DARK, background: "#1C1A17" });
    expect(c.surfaces.background).toBe("#1C1A17");
    expect(c.tone).toBe("dark");
  });

  it("tono medio (#808080): en una plantilla clara se aclara hasta 7:1; en la oscura, tinte", () => {
    expect(deriveMenuColors("#1F4E79", { ground: WHITE, background: "#808080" }).surfaces.background).toBe("#A0A0A0");
    expect(deriveMenuColors("#1F4E79", { ground: DARK, background: "#808080" }).surfaces.background).toBe(
      mix("#808080", "#0A0A0A", 0.88),
    );
  });

  it("con fondo #FFFFFF elegido, card y muted coinciden con los tokens de shadcn", () => {
    expect(deriveMenuColors("#1F4E79", { ground: IVORY, background: "#FFFFFF" }).surfaces).toMatchObject({
      background: "#FFFFFF",
      card: "#FFFFFF",
      muted: "#F5F5F5",
    });
    expect(deriveMenuColors("#1F4E79", { ground: DARK, background: "#0A0A0A" }).surfaces).toMatchObject({
      background: "#0A0A0A",
      card: "#171717",
      muted: "#262626",
    });
  });
});

describe("deriveMenuColors: entradas", () => {
  it("principal no válido usa el color por defecto", () => {
    expect(deriveMenuColors("nope", { ground: WHITE })).toEqual(deriveMenuColors(DEFAULT_PRIMARY, { ground: WHITE }));
    expect(deriveMenuColors(null, { ground: WHITE }).primary).toBe(DEFAULT_PRIMARY);
  });

  it("es determinista y no distingue mayúsculas", () => {
    expect(deriveMenuColors("#C2410C", { ground: IVORY })).toEqual(
      deriveMenuColors("#c2410c", { ground: IVORY }),
    );
  });

  it.each(TEMPLATES)("%s: acento y fondo nulos, vacíos o no válidos = automático", (_id, ground) => {
    const plain = deriveMenuColors("#1F4E79", { ground });
    expect(deriveMenuColors("#1F4E79", { ground, accent: null, background: null })).toEqual(plain);
    expect(deriveMenuColors("#1F4E79", { ground, accent: "rojo", background: "#FFF" })).toEqual(plain);
    expect(deriveMenuColors("#1F4E79", { ground, accent: "  ", background: "" })).toEqual(plain);
    expect(plain.hasCustomAccent).toBe(false);
    expect(plain.accentText).toBe(plain.primaryText);
  });

});

describe("acento", () => {
  it.each([
    // [acento, accentText con paleta #FFFFFF] (con la oscura solo se comprueba el contraste)
    ["#E63946", "#C4303C"],
    ["#FFD60A", "#806B05"],
    ["#1F4E79", "#1F4E79"],
  ])("%s", (accent, light) => {
    const c = deriveMenuColors("#2A9D8F", { ground: WHITE, accent });
    expect(c.hasCustomAccent).toBe(true);
    expect(c.accentText).toBe(light);
    // El principal no cambia por tener acento.
    expect(c.primaryText).toBe(deriveMenuColors("#2A9D8F", { ground: WHITE }).primaryText);
    const dark = deriveMenuColors("#2A9D8F", { ground: DARK, accent });
    expect(contrastRatio(dark.accentText, dark.surfaces.background)).toBeGreaterThanOrEqual(4.5);
  });
});

describe("menuColorStyle", () => {
  it("un juego: cinco del principal y seis de fondo, siempre", () => {
    const c = deriveMenuColors("#FFD60A", { ground: WHITE });
    expect(menuColorStyle(c)).toEqual({
      "--menu-primary": c.primary,
      "--menu-on-primary": c.onPrimary,
      "--menu-primary-text": c.primaryText,
      "--menu-primary-soft": c.primarySoft,
      "--menu-primary-border": c.primaryBorder,
      "--menu-bg": c.surfaces.background,
      "--menu-fg": c.surfaces.foreground,
      "--menu-card": c.surfaces.card,
      "--menu-muted": c.surfaces.muted,
      "--menu-muted-fg": c.surfaces.mutedForeground,
      "--menu-border": c.surfaces.border,
    });
  });

  it("el acento solo con acento elegido", () => {
    expect(menuColorStyle(deriveMenuColors("#1F4E79", { ground: WHITE }))).not.toHaveProperty("--menu-accent-text");
    const c = deriveMenuColors("#1F4E79", { ground: DARK, accent: "#E63946" });
    expect(menuColorStyle(c)["--menu-accent-text"]).toBe(c.accentText);
  });

  it.each(TEMPLATES)("%s: ninguna variable de tema oscuro", (_id, ground) => {
    const style = menuColorStyle(deriveMenuColors("#1F4E79", { ground, accent: "#E63946", background: "#FBF8F2" }));
    expect(Object.keys(style).filter((key) => key.endsWith("-dark"))).toEqual([]);
  });
});

describe("atributos y CSS del body", () => {
  it("data-menu-colors y data-theme-scope con el tono efectivo", () => {
    expect(menuColorAttributes(deriveMenuColors("#1F4E79", { ground: WHITE }))).toEqual({
      "data-menu-colors": "",
      "data-theme-scope": "light",
    });
    expect(menuColorAttributes(deriveMenuColors("#1F4E79", { ground: DARK }))).toEqual({
      "data-menu-colors": "",
      "data-theme-scope": "dark",
    });
    expect(
      menuColorAttributes(deriveMenuColors("#1F4E79", { ground: WHITE, background: "#1C1A17" }))["data-theme-scope"],
    ).toBe("dark");
  });

  it("color-scheme con !important y fondo de la página, solo con la raíz en el documento", () => {
    const c = deriveMenuColors("#1F4E79", { ground: DARK });
    expect(menuBodyKey(c)).toBe("dark-0F0E0D");
    expect(menuBodyCss(c)).toBe(
      'html:has([data-menu-body="dark-0F0E0D"]){color-scheme:dark!important}' +
        'body:has([data-menu-body="dark-0F0E0D"]){background-color:#0F0E0D}',
    );
    const light = deriveMenuColors("#1F4E79", { ground: WHITE });
    expect(menuBodyKey(light)).toBe("light-FFFFFF");
    expect(menuBodyCss(light)).toContain("color-scheme:light!important");
  });

  it("la clave cambia con el tono y la página (React deduplica el <style> por href)", () => {
    const keys = new Set(
      [
        deriveMenuColors("#1F4E79", { ground: WHITE }),
        deriveMenuColors("#1F4E79", { ground: IVORY }),
        deriveMenuColors("#1F4E79", { ground: DARK }),
        deriveMenuColors("#1F4E79", { ground: WHITE, background: "#FBF8F2" }),
      ].map(menuBodyKey),
    );
    expect(keys.size).toBe(4);
  });

  it("solo contiene colores #RRGGBB calculados", () => {
    for (const [, ground] of TEMPLATES) {
      const css = menuBodyCss(deriveMenuColors("#1F4E79", { ground, background: "#123456" }));
      expect(css).toMatch(/^[a-z:()[\]="\-0-9A-F{}!#;]+$/);
    }
  });
});
