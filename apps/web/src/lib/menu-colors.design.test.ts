import { describe, expect, it } from "vitest";

import {
  contrastRatio,
  DARK_BACKGROUNDS,
  DARK_PAGE,
  deriveMenuColors,
  LIGHT_BACKGROUNDS,
  LIGHT_PAGE,
  menuColorStyle,
  MENU_INK,
  MENU_INK_DARK,
  mix,
  relativeLuminance,
  type MenuColorSet,
} from "./menu-colors";

/**
 * Garantías de diseño de la carta (specs/diseno-carta/spec.md §4–§6 y §8): contraste AA en los
 * dos temas con acento y fondo personalizados, criterio de fondo en claro y oscuro, acento y
 * compatibilidad con las opciones vacías.
 */

const WHITE = "#FFFFFF";
const BLACK = "#000000";

/** Niveles por canal de la rejilla determinista: 7 × 7 × 7 = 343 colores. */
const LEVELS = [0x00, 0x33, 0x66, 0x80, 0x99, 0xcc, 0xff];
const GRID: string[] = [];
for (const r of LEVELS) for (const g of LEVELS) for (const b of LEVELS) {
  GRID.push(`#${[r, g, b].map((c) => c.toString(16).padStart(2, "0")).join("")}`.toUpperCase());
}

/**
 * Criterio 4 por tema: textos ≥ 4.5 contra cada fondo; con fondo propio, foreground y
 * mutedForeground ≥ 4.5 contra cada fondo y foreground ≥ 7 contra la página; el principal
 * tiene ≥ 4.5 sobre su texto y el borde solo aparece cuando la superficie se confunde con la página.
 */
function assertTheme(set: MenuColorSet, defaults: readonly string[], label: string) {
  const grounds = set.surfaces ? [set.surfaces.background, set.surfaces.card, set.surfaces.muted] : [...defaults];
  const page = set.surfaces?.background ?? (defaults === LIGHT_BACKGROUNDS ? LIGHT_PAGE : DARK_PAGE);

  const texts = [set.primaryText, set.accentText];
  if (set.surfaces) texts.push(set.surfaces.foreground, set.surfaces.mutedForeground);
  for (const text of texts) {
    for (const bg of grounds) {
      expect(contrastRatio(text, bg), `${label}: texto ${text} sobre ${bg}`).toBeGreaterThanOrEqual(4.5);
    }
  }
  if (set.surfaces) {
    expect(contrastRatio(set.surfaces.foreground, page), `${label}: foreground sobre página`).toBeGreaterThanOrEqual(7);
  }
  expect(contrastRatio(set.primary, set.onPrimary), `${label}: onPrimary sobre primary`).toBeGreaterThanOrEqual(4.5);

  if (contrastRatio(set.primary, page) < 3) {
    expect(set.primaryBorder, `${label}: borde del principal`).toBe(set.primaryText);
  } else {
    expect(set.primaryBorder, `${label}: sin borde`).toBe("transparent");
  }
}

function assertBothThemes(colors: ReturnType<typeof deriveMenuColors>, label: string) {
  assertTheme(colors, LIGHT_BACKGROUNDS, `${label} [claro]`);
  assertTheme(colors.dark, DARK_BACKGROUNDS, `${label} [oscuro]`);
}

describe("criterio 4: principal, acento y fondo con AA en claro y oscuro", () => {
  const PRIMARIES = ["#1F4E79", "#FFD60A", "#FFFFFF", "#000000", "#808080"];
  const BACKGROUNDS = ["#FFFFFF", "#000000", "#777777", "#808080", "#8A8A8A", "#FFD60A", "#FFFF00", "#FBF8F2", "#1C1A17"];

  describe.each(PRIMARIES.map((p) => [p] as const))("principal %s", (primary) => {
    it.each(BACKGROUNDS.map((bg) => [bg] as const))("fondo %s: acento = fondo", (background) => {
      assertBothThemes(deriveMenuColors(primary, { accent: background, background }), `${primary}/${background}/acento=fondo`);
    });

    it.each(BACKGROUNDS.map((bg) => [bg] as const))("fondo %s: acento = principal", (background) => {
      assertBothThemes(deriveMenuColors(primary, { accent: primary, background }), `${primary}/${background}/acento=principal`);
    });

    it.each(BACKGROUNDS.map((bg) => [bg] as const))("fondo %s: principal = fondo", (background) => {
      assertBothThemes(deriveMenuColors(background, { accent: null, background }), `${background}/principal=fondo`);
    });
  });
});

describe("barrido determinista en rejilla (343 fondos × principales × acentos)", () => {
  it("todas las combinaciones cumplen AA en los dos temas", () => {
    const started = Date.now();
    for (const background of GRID) {
      for (const primary of ["#1F4E79", "#FFD60A", "#808080"]) {
        for (const accent of [null, background, "#FFD60A"]) {
          const colors = deriveMenuColors(primary, { accent, background });
          assertBothThemes(colors, `grid ${primary}/${background}/acento=${accent}`);
        }
      }
    }
    expect(Date.now() - started).toBeLessThan(2000);
  });
});

describe("fondo en modo claro", () => {
  it("#FFFFFF se respeta tal cual con tinta oscura", () => {
    const c = deriveMenuColors("#1F4E79", { background: "#FFFFFF" });
    expect(c.surfaces?.background).toBe("#FFFFFF");
    expect(c.surfaces?.foreground).toBe(MENU_INK);
  });

  it("#000000 se respeta tal cual con tinta clara", () => {
    const c = deriveMenuColors("#1F4E79", { background: "#000000" });
    expect(c.surfaces?.background).toBe("#000000");
    expect(c.surfaces?.foreground).toBe(MENU_INK_DARK);
  });

  it("amarillo saturado (#FFD60A) se respeta con tinta oscura", () => {
    const c = deriveMenuColors("#1F4E79", { background: "#FFD60A" });
    expect(c.surfaces?.background).toBe("#FFD60A");
    expect(c.surfaces?.foreground).toBe(MENU_INK);
  });

  it.each(["#777777", "#808080", "#8A8A8A"])("gris medio %s: se mueve al extremo de su tinta hasta 7:1 (primer paso del 5 %%)", (chosen) => {
    const c = deriveMenuColors("#1F4E79", { background: chosen });
    const surfaces = c.surfaces;
    expect(surfaces).not.toBeNull();
    if (!surfaces) return;

    const foreground = surfaces.foreground;
    expect(surfaces.background).not.toBe(chosen);
    expect(contrastRatio(foreground, surfaces.background)).toBeGreaterThanOrEqual(7);

    // Se mueve hacia el extremo de su tinta: claro con tinta oscura, oscuro con tinta clara.
    if (foreground === MENU_INK) {
      expect(relativeLuminance(surfaces.background)).toBeGreaterThan(relativeLuminance(chosen));
    } else {
      expect(foreground).toBe(MENU_INK_DARK);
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
  });
});

describe("fondo en modo oscuro", () => {
  it.each(["#FFFFFF", "#FBF8F2", "#FFD60A", "#777777", "#808080", "#8A8A8A"])(
    "%s se tiñe hacia la página oscura (mix 88 %%)",
    (chosen) => {
      const c = deriveMenuColors("#1F4E79", { background: chosen });
      expect(c.dark.surfaces?.foreground).toBe(MENU_INK_DARK);
      expect(c.dark.surfaces?.background).toBe(mix(chosen, "#0A0A0A", 0.88));
    },
  );

  it.each(["#000000", "#0A0A0A", "#1C1A17"])("%s ya es oscuro y se usa tal cual", (chosen) => {
    const c = deriveMenuColors("#1F4E79", { background: chosen });
    expect(c.dark.surfaces?.foreground).toBe(MENU_INK_DARK);
    expect(c.dark.surfaces?.background).toBe(chosen);
  });

  it("sobre la rejilla: tal cual si llega a 12:1 con #FAFAFA; si no, tinte 88 %", () => {
    for (const background of GRID) {
      const dark = deriveMenuColors("#1F4E79", { background }).dark;
      expect(dark.surfaces?.foreground, `grid ${background}`).toBe(MENU_INK_DARK);
      const expected =
        contrastRatio(background, MENU_INK_DARK) >= 12 ? background : mix(background, "#0A0A0A", 0.88);
      expect(dark.surfaces?.background, `grid ${background}`).toBe(expected);
    }
  });
});

describe("acento", () => {
  it.each(["#1F4E79", "#FFD60A", "#E63946"])("acento igual al principal %s: hasCustomAccent y accentText = primaryText", (primary) => {
    const c = deriveMenuColors(primary, { accent: primary });
    expect(c.hasCustomAccent).toBe(true);
    expect(c.accentText).toBe(c.primaryText);
    expect(c.dark.accentText).toBe(c.dark.primaryText);
    const style = menuColorStyle(c);
    expect(style).toHaveProperty("--menu-accent-text");
    expect(style).toHaveProperty("--menu-accent-text-dark");
  });

  it.each([null, "rojo", "#FFF"])("acento %s = automático: hasCustomAccent false y accentText = primaryText", (accent) => {
    const c = deriveMenuColors("#1F4E79", { accent });
    expect(c.hasCustomAccent).toBe(false);
    expect(c.accentText).toBe(c.primaryText);
    expect(c.dark.hasCustomAccent).toBe(false);
    expect(c.dark.accentText).toBe(c.dark.primaryText);
  });

  it("acento igual al fondo (#FBF8F2 sobre #FBF8F2): se corrige y cumple 4.5:1 en los fondos", () => {
    const c = deriveMenuColors("#1F4E79", { accent: "#FBF8F2", background: "#FBF8F2" });
    // En claro, el acento se confunde con la página y debe corregirse. En oscuro la página es un
    // tinte muy oscuro y #FBF8F2 ya se lee bien, así que no hace falta cambiarlo.
    expect(c.accentText).not.toBe("#FBF8F2");
    assertBothThemes(c, "acento=fondo #FBF8F2");
    for (const bg of [c.surfaces!.background, c.surfaces!.card, c.surfaces!.muted]) {
      expect(contrastRatio(c.accentText, bg)).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe("principal igual al fondo", () => {
  it.each(["#FBF8F2", "#1C1A17"])("%s: en claro el borde es el texto (no transparent) y cumple 4.5:1 con la página", (color) => {
    const c = deriveMenuColors(color, { background: color });
    const page = c.surfaces!.background;
    expect(contrastRatio(c.primary, page)).toBeLessThan(3);
    expect(c.primaryBorder).toBe(c.primaryText);
    expect(c.primaryBorder).not.toBe("transparent");
    expect(contrastRatio(c.primaryBorder, page)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(["#FBF8F2", "#1C1A17"])("%s: en oscuro aplica la regla general (borde solo si la superficie se confunde)", (color) => {
    const c = deriveMenuColors(color, { background: color });
    const darkPage = c.dark.surfaces!.background;
    if (contrastRatio(c.dark.primary, darkPage) < 3) {
      expect(c.dark.primaryBorder).toBe(c.dark.primaryText);
      expect(contrastRatio(c.dark.primaryBorder, darkPage)).toBeGreaterThanOrEqual(4.5);
    } else {
      expect(c.dark.primaryBorder).toBe("transparent");
    }
  });
});

describe("compatibilidad: opciones vacías = automático", () => {
  const PRIMARIES = ["#1F4E79", "#FFD60A", "#000000", "#FFFFFF"];

  it.each(PRIMARIES)("%s: undefined, null y vacías dan el mismo resultado que sin opciones", (primary) => {
    const plain = deriveMenuColors(primary);
    expect(deriveMenuColors(primary, { accent: undefined, background: undefined })).toEqual(plain);
    expect(deriveMenuColors(primary, { accent: null, background: null })).toEqual(plain);
    expect(deriveMenuColors(primary, { accent: "  ", background: "" })).toEqual(plain);
    expect(deriveMenuColors(primary, { accent: "", background: "  " })).toEqual(plain);
  });
});

describe("menuColorStyle: variables según las opciones (sin contar el total)", () => {
  const BG_PREFIXES = ["--menu-bg", "--menu-fg", "--menu-card", "--menu-muted", "--menu-border"];
  const BG_NAMES = [
    "--menu-bg",
    "--menu-fg",
    "--menu-card",
    "--menu-muted",
    "--menu-muted-fg",
    "--menu-border",
  ];
  const PRIMARY_NAMES = [
    "--menu-primary",
    "--menu-on-primary",
    "--menu-primary-text",
    "--menu-primary-soft",
    "--menu-primary-border",
  ];

  it("sin fondo no hay variables de fondo", () => {
    const style = menuColorStyle(deriveMenuColors("#1F4E79"));
    const bgKeys = Object.keys(style).filter((key) => BG_PREFIXES.some((prefix) => key.startsWith(prefix)));
    expect(bgKeys).toEqual([]);
  });

  it("sin acento no hay variables de acento", () => {
    const style = menuColorStyle(deriveMenuColors("#1F4E79", { background: "#FBF8F2" }));
    expect(style).not.toHaveProperty("--menu-accent-text");
    expect(style).not.toHaveProperty("--menu-accent-text-dark");
  });

  it("solo fondo: las seis de fondo en los dos temas y ningún acento", () => {
    const style = menuColorStyle(deriveMenuColors("#1F4E79", { background: "#FBF8F2" }));
    for (const name of BG_NAMES) {
      expect(style, name).toHaveProperty(name);
      expect(style, `${name}-dark`).toHaveProperty(`${name}-dark`);
    }
    expect(style).not.toHaveProperty("--menu-accent-text");
    expect(style).not.toHaveProperty("--menu-accent-text-dark");
  });

  it("solo acento: el acento en los dos temas y ninguna variable de fondo", () => {
    const style = menuColorStyle(deriveMenuColors("#1F4E79", { accent: "#E63946" }));
    expect(style).toHaveProperty("--menu-accent-text");
    expect(style).toHaveProperty("--menu-accent-text-dark");
    const bgKeys = Object.keys(style).filter((key) => BG_PREFIXES.some((prefix) => key.startsWith(prefix)));
    expect(bgKeys).toEqual([]);
  });

  it("las variables --menu-primary* siempre llevan los valores del set (claro y oscuro)", () => {
    const colors = deriveMenuColors("#2A9D8F", { accent: "#E63946", background: "#FBF8F2" });
    const style = menuColorStyle(colors);
    const { dark } = colors;
    expect(style["--menu-primary"]).toBe(colors.primary);
    expect(style["--menu-on-primary"]).toBe(colors.onPrimary);
    expect(style["--menu-primary-text"]).toBe(colors.primaryText);
    expect(style["--menu-primary-soft"]).toBe(colors.primarySoft);
    expect(style["--menu-primary-border"]).toBe(colors.primaryBorder);
    expect(style["--menu-primary-dark"]).toBe(dark.primary);
    expect(style["--menu-on-primary-dark"]).toBe(dark.onPrimary);
    expect(style["--menu-primary-text-dark"]).toBe(dark.primaryText);
    expect(style["--menu-primary-soft-dark"]).toBe(dark.primarySoft);
    expect(style["--menu-primary-border-dark"]).toBe(dark.primaryBorder);
    for (const name of PRIMARY_NAMES) expect(style).toHaveProperty(name);
  });
});
