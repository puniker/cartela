import { ALLERGEN_CODES } from "@cartela/shared/allergens";
import { APP_LANGUAGES } from "@cartela/shared/languages";
import { describe, expect, it } from "vitest";

import { buildMenuView } from "@/lib/public-menu/view-model";
import type { AllergenCatalogEntry, PublicMenu, PublicMenuBusiness } from "@/lib/public-menu/types";

import { buildSampleMenu, isMenuEmpty, previewMenuOrSample, SAMPLE_ID_PREFIX } from "./sample-menu";

const BUSINESS: PublicMenuBusiness = {
  id: "b1",
  name: "Bar Pepe",
  slug: "bar-pepe",
  logoPath: "logos/b1/logo.png",
  location: "Bilbao",
  templateId: "noche",
  primaryColor: "#C2410C",
  accentColor: null,
  backgroundColor: null,
  fontFamily: null,
  defaultLanguage: "es",
  enabledLanguages: ["es", "en", "fr"],
};

const CATALOG: AllergenCatalogEntry[] = ALLERGEN_CODES.map((code, position) => ({
  code,
  position,
  texts: { es: `es:${code}`, en: `en:${code}`, fr: `fr:${code}` },
}));

function realMenu(dishesPerCategory: number[]): PublicMenu {
  return {
    business: BUSINESS,
    categories: dishesPerCategory.map((count, i) => ({
      id: `c${i}`,
      position: i,
      translations: { es: { name: `Cat ${i}` } },
      dishes: Array.from({ length: count }, (_, j) => ({
        id: `d${i}-${j}`,
        position: j,
        price: 5,
        imagePath: null,
        translations: { es: { name: `Plato ${j}` } },
        allergens: [],
      })),
    })),
  };
}

describe("isMenuEmpty", () => {
  it("sin categorías o con categorías sin platos → vacía", () => {
    expect(isMenuEmpty(realMenu([]))).toBe(true);
    expect(isMenuEmpty(realMenu([0, 0]))).toBe(true);
  });

  it("con algún plato → no vacía", () => {
    expect(isMenuEmpty(realMenu([0, 1]))).toBe(false);
  });
});

describe("buildSampleMenu", () => {
  const sample = buildSampleMenu(BUSINESS);
  const dishes = sample.categories.flatMap((category) => category.dishes);

  it("conserva el negocio real (nombre, logo, diseño e idiomas)", () => {
    expect(sample.business).toBe(BUSINESS);
  });

  it("3–4 categorías y unos 8 platos, sin fotos, con alérgenos y un «según mercado»", () => {
    expect(sample.categories.length).toBeGreaterThanOrEqual(3);
    expect(sample.categories.length).toBeLessThanOrEqual(4);
    expect(dishes.length).toBeGreaterThanOrEqual(7);
    expect(dishes.length).toBeLessThanOrEqual(10);
    expect(dishes.every((dish) => dish.imagePath === null)).toBe(true);
    expect(dishes.some((dish) => dish.price === null)).toBe(true);
    expect(dishes.some((dish) => dish.allergens.length > 0)).toBe(true);
    for (const dish of dishes) {
      for (const code of dish.allergens) expect(ALLERGEN_CODES).toContain(code);
    }
  });

  it("ids únicos con prefijo y posiciones en orden", () => {
    const ids = [...sample.categories.map((c) => c.id), ...dishes.map((d) => d.id)];
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.every((id) => id.startsWith(SAMPLE_ID_PREFIX))).toBe(true);
    sample.categories.forEach((category, i) => {
      expect(category.position).toBe(i);
      category.dishes.forEach((dish, j) => expect(dish.position).toBe(j));
    });
  });

  it("solo trae los idiomas activos (y siempre castellano)", () => {
    for (const category of sample.categories) {
      expect(Object.keys(category.translations).sort()).toEqual(["en", "es", "fr"]);
    }
    const onlyBasque = buildSampleMenu({ ...BUSINESS, enabledLanguages: ["eu"] });
    expect(Object.keys(onlyBasque.categories[0]!.translations).sort()).toEqual(["es", "eu"]);
  });

  it("tiene texto en los 8 idiomas (sin fallback en ninguno)", () => {
    const all = buildSampleMenu({ ...BUSINESS, enabledLanguages: [...APP_LANGUAGES] });
    for (const lang of APP_LANGUAGES) {
      const view = buildMenuView(all, lang, CATALOG);
      expect(view.categories).toHaveLength(all.categories.length);
      expect(view.categories.flatMap((c) => c.dishes).every((d) => d.name.text.length > 0)).toBe(true);
      // Los alérgenos del catálogo de prueba solo tienen es/en/fr: el fallback de las traducciones
      // propias es lo que se comprueba aquí.
      const ownTextsFallback = view.categories.some(
        (c) => c.name.isFallback || c.dishes.some((d) => d.name.isFallback || d.description?.isFallback),
      );
      expect(ownTextsFallback).toBe(false);
    }
  });

  it("se pinta como una carta normal: precios y «según mercado»", () => {
    const view = buildMenuView(sample, "es", CATALOG);
    const viewDishes = view.categories.flatMap((c) => c.dishes);
    expect(viewDishes.some((d) => d.isMarketPrice)).toBe(true);
    expect(viewDishes.find((d) => d.name.text === "Croquetas caseras")?.allergens.map((a) => a.code)).toEqual([
      "gluten",
      "eggs",
      "milk",
    ]);
  });
});

describe("previewMenuOrSample", () => {
  it("carta con platos → la real", () => {
    const menu = realMenu([2]);
    expect(previewMenuOrSample(menu)).toEqual({ menu, sample: false });
  });

  it("carta vacía → el ejemplo, marcado", () => {
    const result = previewMenuOrSample(realMenu([0]));
    expect(result.sample).toBe(true);
    expect(result.menu.categories[0]!.id.startsWith(SAMPLE_ID_PREFIX)).toBe(true);
  });
});
