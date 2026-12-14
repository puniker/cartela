import { describe, expect, it } from "vitest";

import { getMenuTexts } from "@/lib/public-menu/menu-i18n";

import { dishCount, fillText, langOf, monogram } from "./text-helpers";

describe("langOf", () => {
  it("solo marca el idioma de los textos en fallback", () => {
    expect(langOf({ lang: "es", isFallback: true })).toBe("es");
    expect(langOf({ lang: "en", isFallback: false })).toBeUndefined();
    expect(langOf({ lang: "es", isFallback: false })).toBeUndefined();
  });
});

describe("fillText", () => {
  it("rellena los huecos conocidos y deja los demás", () => {
    expect(fillText("{current} de {total}", { current: 2, total: 9 })).toBe("2 de 9");
    expect(fillText("{name} aún está preparando su carta", { name: "Casa Lucía" })).toBe(
      "Casa Lucía aún está preparando su carta",
    );
    expect(fillText("Hola {x}", {})).toBe("Hola {x}");
  });
});

describe("dishCount", () => {
  const texts = getMenuTexts("es");
  it("singular y plural, de platos o de bebidas", () => {
    expect(dishCount(texts, 1)).toBe("1 plato");
    expect(dishCount(texts, 5)).toBe("5 platos");
    expect(dishCount(texts, 1, "drink")).toBe("1 bebida");
    expect(dishCount(texts, 8, "drink")).toBe("8 bebidas");
    expect(dishCount(getMenuTexts("en"), 8, "drink")).toBe("8 drinks");
  });
});

describe("monogram", () => {
  it("iniciales de las palabras con significado, como mucho dos", () => {
    expect(monogram("Casa Lucía")).toBe("CL");
    expect(monogram("Naranjo")).toBe("N");
    expect(monogram("La Farola del Puerto")).toBe("FP");
    expect(monogram("Bar Txoko")).toBe("BT");
    expect(monogram("  ¡Ñam! ")).toBe("Ñ");
    expect(monogram("El de la esquina")).toBe("E");
  });
});
