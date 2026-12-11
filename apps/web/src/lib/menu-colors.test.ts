import { describe, expect, it } from "vitest";

import {
  contrastRatio,
  DARK_BACKGROUNDS,
  DARK_PAGE,
  DEFAULT_PRIMARY,
  deriveMenuColors,
  LIGHT_BACKGROUNDS,
  LIGHT_PAGE,
  menuBodyBackgroundCss,
  menuColorAttributes,
  menuColorStyle,
  MENU_INK,
  MENU_INK_DARK,
  mix,
  normalizeHex,
  relativeLuminance,
  TEMPLATE_BACKGROUNDS,
  type MenuColorSet,
  type MenuTemplateId,
} from "./menu-colors";

const TEMPLATES: MenuTemplateId[] = ["clasica", "moderna", "minimal"];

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
];

const random = rng(20261112);
const RANDOM_COLORS = Array.from({ length: 3000 }, () => hex(Math.floor(random() * 0x1000000)));

/** Garantías AA de un tema: texto sobre la superficie, texto sobre los fondos y borde de UI. */
function assertSet(c: MenuColorSet, backgrounds: readonly string[], page: string) {
  // Texto sobre la superficie primaria.
  expect(contrastRatio(c.primary, c.onPrimary)).toBeGreaterThanOrEqual(4.5);
  // primaryText sobre todos los fondos del tema y sobre el tinte suave.
  for (const bg of [...backgrounds, c.primarySoft]) {
    expect(contrastRatio(c.primaryText, bg)).toBeGreaterThanOrEqual(4.5);
  }
  // La superficie se distingue de la página (3:1 de UI) o lleva un borde legible.
  if (contrastRatio(c.primary, page) < 3) {
    expect(c.primaryBorder).toBe(c.primaryText);
    expect(contrastRatio(c.primaryBorder, page)).toBeGreaterThanOrEqual(4.5);
  } else {
    expect(c.primaryBorder).toBe("transparent");
  }
}

function assertGuarantees(input: string, template: MenuTemplateId) {
  const c = deriveMenuColors(input, template);
  assertSet(c, TEMPLATE_BACKGROUNDS[template], LIGHT_PAGE);
  assertSet(c.dark, DARK_BACKGROUNDS, DARK_PAGE);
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

describe("deriveMenuColors: ejemplos en claro", () => {
  it.each([
    ["#1F4E79", "#1F4E79", "#FFFFFF", "#1F4E79", "transparent"],
    ["#FFD60A", "#FFD60A", MENU_INK, "#806B05", "#806B05"],
    ["#E63946", "#E63946", MENU_INK, "#C4303C", "transparent"],
    ["#2A9D8F", "#2A9D8F", MENU_INK, "#20766B", "transparent"],
    ["#FFFFFF", "#FFFFFF", MENU_INK, "#666666", "#666666"],
    ["#000000", "#000000", "#FFFFFF", "#000000", "transparent"],
  ])("%s", (input, primary, onPrimary, primaryText, primaryBorder) => {
    const c = deriveMenuColors(input, "moderna");
    expect(c.primary).toBe(primary);
    expect(c.onPrimary).toBe(onPrimary);
    expect(c.primaryText).toBe(primaryText);
    expect(c.primaryBorder).toBe(primaryBorder);
  });

  it("entrada inválida usa el color por defecto", () => {
    expect(deriveMenuColors("nope", "clasica")).toEqual(deriveMenuColors(DEFAULT_PRIMARY, "clasica"));
    expect(deriveMenuColors(null, "minimal").primary).toBe(DEFAULT_PRIMARY);
  });

  it("es determinista", () => {
    expect(deriveMenuColors("#C2410C", "clasica")).toEqual(deriveMenuColors("#c2410c", "clasica"));
  });
});

describe("deriveMenuColors: tema oscuro", () => {
  it.each([
    // [elegido, primary, onPrimary, primaryText, primaryBorder]
    ["#1F4E79", "#1F4E79", "#FFFFFF", "#7995AF", "#7995AF"], // por defecto: se aclara el texto y lleva borde
    ["#000000", "#000000", "#FFFFFF", "#8C8C8C", "#8C8C8C"], // muy oscuro
    ["#111111", "#111111", "#FFFFFF", "#949494", "#949494"], // muy oscuro
    ["#FFFFFF", "#FFFFFF", MENU_INK, "#FFFFFF", "transparent"], // muy claro: ya contrasta
    ["#FAFAFA", "#FAFAFA", MENU_INK, "#FAFAFA", "transparent"], // muy claro
    ["#FFD60A", "#FFD60A", MENU_INK, "#FFD60A", "transparent"], // amarillo: se respeta tal cual
  ])("%s", (input, primary, onPrimary, primaryText, primaryBorder) => {
    const { dark } = deriveMenuColors(input, "moderna");
    expect(dark.primary).toBe(primary);
    expect(dark.onPrimary).toBe(onPrimary);
    expect(dark.primaryText).toBe(primaryText);
    expect(dark.primaryBorder).toBe(primaryBorder);
    assertSet(dark, DARK_BACKGROUNDS, DARK_PAGE);
  });

  it.each(["#1F4E79", "#000000", "#111111", "#FFFFFF", "#FAFAFA", "#FFD60A", "#808080", "#E63946"])(
    "%s: primaryText es AA (4.5:1) sobre background, card y muted oscuros",
    (input) => {
      const { dark } = deriveMenuColors(input);
      for (const bg of DARK_BACKGROUNDS) {
        expect(contrastRatio(dark.primaryText, bg)).toBeGreaterThanOrEqual(4.5);
      }
      // La superficie o su borde se ven sobre la página (3:1 de UI).
      const visible = dark.primaryBorder === "transparent" ? dark.primary : dark.primaryBorder;
      expect(contrastRatio(visible, DARK_PAGE)).toBeGreaterThanOrEqual(3);
    },
  );

  it("en claro, la superficie o su borde se ven sobre la página (3:1 de UI)", () => {
    for (const input of ["#FFFFFF", "#FAFAFA", "#FFD60A", "#1F4E79"]) {
      const c = deriveMenuColors(input);
      const visible = c.primaryBorder === "transparent" ? c.primary : c.primaryBorder;
      expect(contrastRatio(visible, LIGHT_PAGE)).toBeGreaterThanOrEqual(3);
      for (const bg of LIGHT_BACKGROUNDS) expect(contrastRatio(c.primaryText, bg)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("los foregrounds de los temas tienen AA sobre sus fondos (red de seguridad del algoritmo)", () => {
    for (const bg of DARK_BACKGROUNDS) expect(contrastRatio(MENU_INK_DARK, bg)).toBeGreaterThanOrEqual(4.5);
    for (const bg of LIGHT_BACKGROUNDS) expect(contrastRatio(MENU_INK, bg)).toBeGreaterThanOrEqual(4.5);
  });
});

describe("deriveMenuColors: garantías AA en los dos temas", () => {
  for (const template of TEMPLATES) {
    it(`casos límite en ${template}`, () => {
      for (const color of EDGE_CASES) assertGuarantees(color, template);
    });

    it(`3000 colores aleatorios en ${template}`, () => {
      for (const color of RANDOM_COLORS) assertGuarantees(color, template);
    });
  }
});

describe("menuColorStyle", () => {
  it("expone las cinco variables CSS de cada tema", () => {
    const c = deriveMenuColors("#FFD60A", "moderna");
    expect(menuColorStyle(c)).toEqual({
      "--menu-primary": c.primary,
      "--menu-on-primary": c.onPrimary,
      "--menu-primary-text": c.primaryText,
      "--menu-primary-soft": c.primarySoft,
      "--menu-primary-border": c.primaryBorder,
      "--menu-primary-dark": c.dark.primary,
      "--menu-on-primary-dark": c.dark.onPrimary,
      "--menu-primary-text-dark": c.dark.primaryText,
      "--menu-primary-soft-dark": c.dark.primarySoft,
      "--menu-primary-border-dark": c.dark.primaryBorder,
    });
  });
});

// ---------- acento y fondo personalizados (specs/diseno-carta/spec.md §6) ----------

/** Fondos con texto de un tema: los derivados si hay fondo personalizado; si no, los de shadcn. */
function groundsOf(c: MenuColorSet, fallback: readonly string[]): string[] {
  return c.surfaces ? [c.surfaces.background, c.surfaces.card, c.surfaces.muted] : [...fallback];
}

/** Criterio 4 del spec: texto, mutedForeground, primaryText y accentText >= 4.5:1 en página, card y muted. */
function assertCustomSet(c: MenuColorSet, fallback: readonly string[], fallbackPage: string) {
  const grounds = groundsOf(c, fallback);
  const page = c.surfaces?.background ?? fallbackPage;
  const texts = [c.primaryText, c.accentText];
  if (c.surfaces) texts.push(c.surfaces.foreground, c.surfaces.mutedForeground);
  for (const text of texts) {
    for (const bg of grounds) expect(contrastRatio(text, bg)).toBeGreaterThanOrEqual(4.5);
  }
  expect(contrastRatio(c.primary, c.onPrimary)).toBeGreaterThanOrEqual(4.5);
  if (c.surfaces) {
    expect(contrastRatio(c.surfaces.foreground, page)).toBeGreaterThanOrEqual(7);
    expect(contrastRatio(c.surfaces.border, page)).toBeGreaterThanOrEqual(1.5);
    expect(contrastRatio(c.surfaces.border, c.surfaces.card)).toBeGreaterThanOrEqual(1.5);
  }
  // La superficie `primary` se distingue de la página efectiva o lleva borde legible.
  if (contrastRatio(c.primary, page) < 3) {
    expect(c.primaryBorder).toBe(c.primaryText);
  } else {
    expect(c.primaryBorder).toBe("transparent");
  }
}

describe("deriveMenuColors: sin opciones = comportamiento de siempre", () => {
  it.each(EDGE_CASES)("%s: opciones nulas o ausentes dan lo mismo que la llamada antigua", (input) => {
    const legacy = deriveMenuColors(input, "clasica");
    expect(deriveMenuColors(input)).toEqual(legacy);
    expect(deriveMenuColors(input, {})).toEqual(legacy);
    expect(deriveMenuColors(input, { accent: null, background: null })).toEqual(legacy);
    // Valores no válidos = automático.
    expect(deriveMenuColors(input, { accent: "rojo", background: "#FFF" })).toEqual(legacy);
    for (const set of [legacy, legacy.dark]) {
      expect(set.accentText).toBe(set.primaryText);
      expect(set.hasCustomAccent).toBe(false);
      expect(set.surfaces).toBeNull();
    }
  });

  it("menuColorStyle no inyecta variables de acento ni de fondo", () => {
    const style = menuColorStyle(deriveMenuColors("#1F4E79", { accent: null, background: null }));
    expect(Object.keys(style)).toHaveLength(10);
  });
});

describe("deriveMenuColors: fondo personalizado", () => {
  it("fondo claro (#FBF8F2): se respeta en claro y en oscuro pasa a su tinte oscuro", () => {
    const c = deriveMenuColors("#1F4E79", { background: "#fbf8f2" });
    expect(c.surfaces).toMatchObject({ background: "#FBF8F2", foreground: MENU_INK });
    expect(c.dark.surfaces).toMatchObject({ background: mix("#FBF8F2", "#0A0A0A", 0.88), foreground: MENU_INK_DARK });
    expect(c.dark.surfaces?.background).toBe("#272726");
    // El azul por defecto sigue valiendo como texto sobre el beige.
    expect(c.primaryText).toBe("#1F4E79");
    assertCustomSet(c, LIGHT_BACKGROUNDS, LIGHT_PAGE);
    assertCustomSet(c.dark, DARK_BACKGROUNDS, DARK_PAGE);
  });

  it("fondo oscuro (#1C1A17): en claro es la página con texto claro; en oscuro se usa tal cual", () => {
    const c = deriveMenuColors("#1F4E79", { background: "#1C1A17" });
    expect(c.surfaces).toMatchObject({ background: "#1C1A17", foreground: MENU_INK_DARK });
    expect(c.dark.surfaces).toMatchObject({ background: "#1C1A17", foreground: MENU_INK_DARK });
    // Sobre fondo oscuro el texto del color principal se aclara también en el tema claro.
    expect(contrastRatio(c.primaryText, "#1C1A17")).toBeGreaterThanOrEqual(4.5);
    expect(relativeLuminance(c.primaryText)).toBeGreaterThan(relativeLuminance("#1F4E79"));
    assertCustomSet(c, LIGHT_BACKGROUNDS, LIGHT_PAGE);
    assertCustomSet(c.dark, DARK_BACKGROUNDS, DARK_PAGE);
  });

  it("tono medio (#808080): en claro se aclara el fondo hasta que el texto llega a 7:1", () => {
    const c = deriveMenuColors("#1F4E79", { background: "#808080" });
    expect(c.surfaces?.background).toBe("#A0A0A0");
    expect(c.surfaces?.foreground).toBe(MENU_INK);
    expect(contrastRatio(MENU_INK, "#A0A0A0")).toBeGreaterThanOrEqual(7);
    expect(contrastRatio(MENU_INK, mix("#808080", "#FFFFFF", 0.2))).toBeLessThan(7);
    // En oscuro: tinte del 88 %.
    expect(c.dark.surfaces?.background).toBe(mix("#808080", "#0A0A0A", 0.88));
    assertCustomSet(c, LIGHT_BACKGROUNDS, LIGHT_PAGE);
    assertCustomSet(c.dark, DARK_BACKGROUNDS, DARK_PAGE);
  });

  it("tono medio oscuro (#595959): en claro se oscurece el fondo (texto claro)", () => {
    const c = deriveMenuColors("#1F4E79", { background: "#595959" });
    expect(c.surfaces?.foreground).toBe(MENU_INK_DARK);
    expect(relativeLuminance(c.surfaces!.background)).toBeLessThan(relativeLuminance("#595959"));
    expect(contrastRatio(MENU_INK_DARK, c.surfaces!.background)).toBeGreaterThanOrEqual(7);
  });

  it("con #FFFFFF y #0A0A0A, card y muted coinciden con los tokens de shadcn", () => {
    const white = deriveMenuColors("#1F4E79", { background: "#FFFFFF" }).surfaces;
    expect(white).toMatchObject({ background: "#FFFFFF", card: "#FFFFFF", muted: "#F5F5F5" });
    const black = deriveMenuColors("#1F4E79", { background: "#0A0A0A" }).dark.surfaces;
    expect(black).toMatchObject({ background: "#0A0A0A", card: "#171717", muted: "#262626" });
  });

  it("menuColorStyle inyecta las seis variables de fondo de cada tema", () => {
    const c = deriveMenuColors("#1F4E79", { background: "#FBF8F2" });
    const style = menuColorStyle(c);
    expect(style).toMatchObject({
      "--menu-bg": c.surfaces!.background,
      "--menu-fg": c.surfaces!.foreground,
      "--menu-card": c.surfaces!.card,
      "--menu-muted": c.surfaces!.muted,
      "--menu-muted-fg": c.surfaces!.mutedForeground,
      "--menu-border": c.surfaces!.border,
      "--menu-bg-dark": c.dark.surfaces!.background,
      "--menu-fg-dark": c.dark.surfaces!.foreground,
      "--menu-card-dark": c.dark.surfaces!.card,
      "--menu-muted-dark": c.dark.surfaces!.muted,
      "--menu-muted-fg-dark": c.dark.surfaces!.mutedForeground,
      "--menu-border-dark": c.dark.surfaces!.border,
    });
    expect(style["--menu-accent-text"]).toBeUndefined();
  });
});

describe("deriveMenuColors: acento", () => {
  it.each([
    // [acento, accentText claro, accentText oscuro]: mismo ajuste que el color principal.
    ["#E63946", "#C4303C", "#EB616B"],
    ["#FFD60A", "#806B05", "#FFD60A"],
    ["#1F4E79", "#1F4E79", "#7995AF"],
  ])("%s", (accent, light, dark) => {
    const c = deriveMenuColors("#2A9D8F", { accent });
    expect(c.hasCustomAccent).toBe(true);
    expect(c.dark.hasCustomAccent).toBe(true);
    expect(c.accentText).toBe(light);
    expect(c.dark.accentText).toBe(dark);
    // El principal no cambia por tener acento.
    expect(c.primaryText).toBe(deriveMenuColors("#2A9D8F").primaryText);
    expect(menuColorStyle(c)).toMatchObject({ "--menu-accent-text": light, "--menu-accent-text-dark": dark });
  });

  it("el acento se ajusta contra el fondo personalizado", () => {
    const c = deriveMenuColors("#1F4E79", { accent: "#E63946", background: "#FBF8F2" });
    for (const bg of groundsOf(c, LIGHT_BACKGROUNDS)) expect(contrastRatio(c.accentText, bg)).toBeGreaterThanOrEqual(4.5);
    expect(c.accentText).toBe("#C4303C");
  });
});

describe("deriveMenuColors: garantías AA con acento y fondo (criterio 4)", () => {
  const combos = rng(20261211);
  const pick = () => hex(Math.floor(combos() * 0x1000000));

  it("casos límite × casos límite", () => {
    for (const background of EDGE_CASES) {
      for (const accent of [...EDGE_CASES.slice(0, 6), null]) {
        const c = deriveMenuColors(EDGE_CASES[(background.length + (accent?.charCodeAt(2) ?? 0)) % EDGE_CASES.length], {
          accent,
          background,
        });
        assertCustomSet(c, LIGHT_BACKGROUNDS, LIGHT_PAGE);
        assertCustomSet(c.dark, DARK_BACKGROUNDS, DARK_PAGE);
      }
    }
  });

  it("3000 combinaciones aleatorias de principal, acento y fondo", () => {
    for (let i = 0; i < 3000; i++) {
      const c = deriveMenuColors(pick(), { accent: pick(), background: pick() });
      assertCustomSet(c, LIGHT_BACKGROUNDS, LIGHT_PAGE);
      assertCustomSet(c.dark, DARK_BACKGROUNDS, DARK_PAGE);
    }
  });

  it("en oscuro, un fondo ya oscuro (>= 12:1 con #FAFAFA) se respeta y el resto se tiñe", () => {
    for (let i = 0; i < 500; i++) {
      const background = pick();
      const page = deriveMenuColors("#1F4E79", { background }).dark.surfaces!.background;
      if (contrastRatio(background, MENU_INK_DARK) >= 12) expect(page).toBe(background);
      else expect(page).toBe(mix(background, "#0A0A0A", 0.88));
    }
  });
});

describe("tono de la página, atributos y fondo del body", () => {
  it("sin fondo propio: página clara en claro y oscura en oscuro; solo data-menu-colors", () => {
    const c = deriveMenuColors("#1F4E79");
    expect(c.pageIsDark).toBe(false);
    expect(c.dark.pageIsDark).toBe(true);
    expect(menuColorAttributes(c)).toEqual({ "data-menu-colors": "" });
    expect(menuBodyBackgroundCss(c)).toBeNull();
  });

  it("fondo claro: data-menu-bg, sin tono oscuro", () => {
    const c = deriveMenuColors("#1F4E79", { background: "#FBF8F2" });
    expect(c.pageIsDark).toBe(false);
    expect(c.dark.pageIsDark).toBe(true);
    expect(menuColorAttributes(c)).toEqual({ "data-menu-colors": "", "data-menu-bg": "" });
  });

  it("fondo oscuro: también la página del tema claro es oscura (placa del logo y tokens oscuros)", () => {
    const c = deriveMenuColors("#1F4E79", { background: "#1C1A17" });
    expect(c.pageIsDark).toBe(true);
    expect(menuColorAttributes(c)).toEqual({ "data-menu-colors": "", "data-menu-bg": "", "data-menu-tone": "dark" });
  });

  it("el body usa el fondo efectivo de cada tema", () => {
    const c = deriveMenuColors("#1F4E79", { background: "#FBF8F2" });
    expect(menuBodyBackgroundCss(c)).toBe(
      "body{background-color:#FBF8F2}.dark body{background-color:#272726}",
    );
  });
});
