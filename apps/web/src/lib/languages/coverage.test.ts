import { describe, expect, it } from "vitest";

import { computeTranslationCoverage, isTranslationComplete } from "./coverage";

describe("isTranslationComplete", () => {
  it("exige el nombre en el idioma", () => {
    expect(isTranslationComplete({ es: { name: "Croquetas" } }, "en")).toBe(false);
    expect(isTranslationComplete({ es: { name: "Croquetas" }, en: { name: "  " } }, "en")).toBe(false);
    expect(isTranslationComplete({ es: { name: "Croquetas" }, en: { name: "Croquettes" } }, "en")).toBe(true);
  });

  it("exige la descripción solo si el castellano la tiene", () => {
    const withDescription = { es: { name: "Croquetas", description: "De jamón" }, en: { name: "Croquettes" } };
    expect(isTranslationComplete(withDescription, "en")).toBe(false);
    expect(
      isTranslationComplete({ ...withDescription, en: { name: "Croquettes", description: "Ham" } }, "en"),
    ).toBe(true);
    expect(isTranslationComplete({ es: { name: "Croquetas", description: " " }, en: { name: "Croquettes" } }, "en")).toBe(
      true,
    );
  });

  it("el castellano siempre está completo", () => {
    expect(isTranslationComplete({}, "es")).toBe(true);
  });
});

describe("computeTranslationCoverage", () => {
  const categories = [
    { translations: { es: { name: "Raciones" }, en: { name: "Portions" }, eu: { name: "Errazioak" } } },
    { translations: { es: { name: "Bebidas" }, en: { name: "Drinks" } } },
  ];
  const dishes = [
    { translations: { es: { name: "Croquetas", description: "De jamón" }, en: { name: "Croquettes", description: "Ham" } } },
    { translations: { es: { name: "Tortilla", description: "Con cebolla" }, en: { name: "Omelette" } } },
    { translations: { es: { name: "Agua" }, en: { name: "Water" }, eu: { name: "Ura" } } },
  ];

  it("cuenta platos y categorías completos por idioma activo, sin el castellano", () => {
    const coverage = computeTranslationCoverage({ categories, dishes }, ["es", "en", "eu"]);
    expect(Object.keys(coverage).sort()).toEqual(["en", "eu"]);
    expect(coverage.en).toEqual({
      dishes: { translated: 2, total: 3 },
      categories: { translated: 2, total: 2 },
      complete: false,
    });
    expect(coverage.eu).toEqual({
      dishes: { translated: 1, total: 3 },
      categories: { translated: 1, total: 2 },
      complete: false,
    });
  });

  it("marca como completo un idioma con todo traducido", () => {
    const coverage = computeTranslationCoverage({ categories, dishes: dishes.slice(0, 1) }, ["en"]);
    expect(coverage.en?.complete).toBe(true);
  });

  it("una carta vacía cuenta como completa", () => {
    expect(computeTranslationCoverage({ categories: [], dishes: [] }, ["fr"])).toEqual({
      fr: { dishes: { translated: 0, total: 0 }, categories: { translated: 0, total: 0 }, complete: true },
    });
  });

  it("tolera jsonb inválido o nulo", () => {
    const coverage = computeTranslationCoverage({ categories: [{ translations: null }], dishes: [{ translations: "x" }] }, ["de"]);
    expect(coverage.de).toEqual({
      dishes: { translated: 0, total: 1 },
      categories: { translated: 0, total: 1 },
      complete: false,
    });
  });
});
