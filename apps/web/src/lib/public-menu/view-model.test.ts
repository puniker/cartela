import { describe, expect, it } from "vitest";

import type { AllergenCatalogEntry, PublicMenu } from "./types";
import { buildMenuView } from "./view-model";

const catalog: AllergenCatalogEntry[] = [
  { code: "gluten", position: 0, texts: { es: "Gluten", en: "Gluten", de: "Gluten" } },
  { code: "eggs", position: 2, texts: { es: "Huevos", en: "Eggs" } },
  { code: "milk", position: 6, texts: { es: "Leche", en: "Milk", de: "Milch" } },
];

const menu: PublicMenu = {
  business: {
    id: "b1",
    name: "Bar",
    slug: "bar",
    logoPath: null,
    location: null,
    templateId: "mantel",
    primaryColor: "#1F4E79",
    accentColor: null,
    backgroundColor: null,
    fontFamily: null,
    defaultLanguage: "es",
    enabledLanguages: ["es", "en", "de"],
  },
  categories: [
    {
      id: "c1",
      position: 0,
      translations: { es: { name: "Raciones" }, en: { name: "Sharing plates" } },
      dishes: [
        {
          id: "d1",
          position: 0,
          price: 9,
          imagePath: null,
          translations: {
            es: { name: "Croquetas", description: "Caseras" },
            en: { name: "Croquettes" },
          },
          allergens: ["milk", "gluten", "eggs"],
        },
        {
          id: "d2",
          position: 1,
          price: null,
          imagePath: null,
          translations: { es: { name: "Pulpo" }, en: { name: "Octopus" } },
          allergens: [],
        },
      ],
    },
    // Categoría visible sin platos disponibles: se oculta.
    { id: "c2", position: 1, translations: { es: { name: "Postres" } }, dishes: [] },
  ],
};

describe("buildMenuView", () => {
  it("oculta categorías sin platos y crea anclas", () => {
    const view = buildMenuView(menu, "en", catalog);
    expect(view.categories.map((c) => c.anchorId)).toEqual(["cat-c1"]);
  });

  it("traduce, cae a castellano marcando lang=es y avisa del fallback", () => {
    const view = buildMenuView(menu, "en", catalog);
    const [croquetas, pulpo] = view.categories[0]!.dishes;
    expect(view.categories[0]!.name).toEqual({ text: "Sharing plates", lang: "en", isFallback: false });
    expect(croquetas!.name).toEqual({ text: "Croquettes", lang: "en", isFallback: false });
    expect(croquetas!.description).toEqual({ text: "Caseras", lang: "es", isFallback: true });
    expect(pulpo!.description).toBeNull();
    expect(view.hasFallback).toBe(true);
  });

  it("en castellano no hay fallback", () => {
    expect(buildMenuView(menu, "es", catalog).hasFallback).toBe(false);
  });

  it("precio formateado o 'según mercado' en el idioma de la carta", () => {
    const [croquetas, pulpo] = buildMenuView(menu, "de", catalog).categories[0]!.dishes;
    expect(croquetas!.price).toBe("9,00\u00a0€");
    expect(croquetas!.isMarketPrice).toBe(false);
    expect(pulpo!.price).toBe("Tagespreis");
    expect(pulpo!.isMarketPrice).toBe(true);
  });

  it("alérgenos en orden oficial con el texto fijo del idioma (y castellano si faltara)", () => {
    const [croquetas] = buildMenuView(menu, "de", catalog).categories[0]!.dishes;
    expect(croquetas!.allergens).toEqual([
      { code: "gluten", label: "Gluten", lang: "de", isFallback: false },
      { code: "eggs", label: "Huevos", lang: "es", isFallback: true },
      { code: "milk", label: "Milch", lang: "de", isFallback: false },
    ]);
  });

  it("plato sin alérgenos → lista vacía (no se pinta nada)", () => {
    const [, pulpo] = buildMenuView(menu, "en", catalog).categories[0]!.dishes;
    expect(pulpo!.allergens).toEqual([]);
  });

  it("sin categorías → carta vacía", () => {
    expect(buildMenuView({ ...menu, categories: [] }, "es", catalog)).toEqual({ categories: [], hasFallback: false });
  });
});
