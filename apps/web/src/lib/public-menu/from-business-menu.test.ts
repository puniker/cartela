import type { BusinessMenuResponse, BusinessSummary, Category, Dish } from "@cartela/shared/schemas";
import { describe, expect, it } from "vitest";

import { toPreviewPublicMenu } from "./from-business-menu";
import { normalizePublicMenu } from "./normalize";

const BUSINESS: BusinessSummary = {
  id: "b1",
  name: "Bar Pepe",
  slug: "bar-pepe",
  logo_path: "logos/b1/logo.png",
  location: "Bilbao",
  template_id: "noche",
  primary_color: "#c2410c",
  accent_color: "#e63946",
  background_color: null,
  font_family: "rounded",
  default_language: "en",
  enabled_languages: ["es", "en", "fr"],
  plan: "free",
  is_published: false,
  daily_reset_enabled: true,
};

function category(id: string, position: number, extra: Partial<Category> = {}): Category {
  return {
    id,
    position,
    is_visible: true,
    translations: { es: { name: `Cat ${id}` }, en: { name: `Cat ${id} en` }, de: { name: `Kat ${id}` } },
    ...extra,
  };
}

function dish(id: string, categoryId: string, position: number, extra: Partial<Dish> = {}): Dish {
  return {
    id,
    category_id: categoryId,
    position,
    price: 8.5,
    image_path: null,
    is_available: true,
    sold_out_at: null,
    translations: { es: { name: `Plato ${id}`, description: "Rico" }, it: { name: `Piatto ${id}` } },
    allergen_codes: ["gluten", "milk"],
    ...extra,
  };
}

const MENU: BusinessMenuResponse = {
  categories: [category("c2", 2), category("c1", 1), category("oculta", 0, { is_visible: false })],
  dishes: [
    dish("d3", "c1", 3),
    dish("d1", "c1", 1, { price: null, image_path: "dish-images/b1/d1/a.webp" }),
    dish("agotado", "c1", 2, { is_available: false, sold_out_at: "2026-12-11T13:10:00.000Z" }),
    dish("d4", "c2", 0),
    dish("de-oculta", "oculta", 0),
  ],
};

describe("toPreviewPublicMenu", () => {
  const menu = toPreviewPublicMenu(BUSINESS, MENU);

  it("solo categorías visibles con todos sus platos, ordenados por position", () => {
    expect(menu.categories.map((c) => c.id)).toEqual(["c1", "c2"]);
    expect(menu.categories[0]!.dishes.map((d) => d.id)).toEqual(["d1", "agotado", "d3"]);
    expect(menu.categories[1]!.dishes.map((d) => d.id)).toEqual(["d4"]);
  });

  it("los agotados salen como agotados (como en la carta pública), no se filtran", () => {
    const byId = new Map(menu.categories.flatMap((c) => c.dishes).map((d) => [d.id, d]));
    expect(byId.get("agotado")!.soldOut).toBe(true);
    expect(byId.get("d1")!.soldOut).toBe(false);
    expect(byId.get("d4")!.soldOut).toBe(false);
  });

  it("filtra las traducciones por los idiomas activos (siempre con es)", () => {
    expect(menu.categories[0]!.translations).toEqual({ es: { name: "Cat c1" }, en: { name: "Cat c1 en" } });
    expect(menu.categories[0]!.dishes[0]!.translations).toEqual({ es: { name: "Plato d1", description: "Rico" } });
  });

  it("negocio en camelCase con colores normalizados, aunque no esté publicado", () => {
    expect(menu.business).toEqual({
      id: "b1",
      name: "Bar Pepe",
      slug: "bar-pepe",
      logoPath: "logos/b1/logo.png",
      location: "Bilbao",
      templateId: "noche",
      primaryColor: "#c2410c",
      accentColor: "#E63946",
      backgroundColor: null,
      fontFamily: "rounded",
      defaultLanguage: "en",
      enabledLanguages: ["es", "en", "fr"],
    });
  });

  it("precio, foto y alérgenos de cada plato", () => {
    expect(menu.categories[0]!.dishes[0]).toMatchObject({
      price: null,
      imagePath: "dish-images/b1/d1/a.webp",
      allergens: ["gluten", "milk"],
    });
    expect(menu.categories[0]!.dishes[1]!.price).toBe(8.5);
  });

  it("da lo mismo que la respuesta equivalente de la API pública", () => {
    const fromApi = normalizePublicMenu({
      status: "ok",
      business: {
        id: "b1",
        name: "Bar Pepe",
        slug: "bar-pepe",
        logo_path: "logos/b1/logo.png",
        location: "Bilbao",
        template_id: "noche",
        primary_color: "#c2410c",
        accent_color: "#e63946",
        background_color: null,
        font_family: "rounded",
        default_language: "en",
        enabled_languages: ["es", "en", "fr"],
      },
      categories: [
        {
          id: "c1",
          position: 1,
          translations: { es: { name: "Cat c1" }, en: { name: "Cat c1 en" } },
          dishes: [
            {
              id: "d1",
              position: 1,
              price: null,
              image_path: "dish-images/b1/d1/a.webp",
              translations: { es: { name: "Plato d1", description: "Rico" } },
              allergens: ["gluten", "milk"],
              is_available: true,
            },
            {
              id: "agotado",
              position: 2,
              price: 8.5,
              image_path: null,
              translations: { es: { name: "Plato agotado", description: "Rico" } },
              allergens: ["gluten", "milk"],
              is_available: false,
            },
            {
              id: "d3",
              position: 3,
              price: 8.5,
              image_path: null,
              translations: { es: { name: "Plato d3", description: "Rico" } },
              allergens: ["gluten", "milk"],
              is_available: true,
            },
          ],
        },
        {
          id: "c2",
          position: 2,
          translations: { es: { name: "Cat c2" }, en: { name: "Cat c2 en" } },
          dishes: [
            {
              id: "d4",
              position: 0,
              price: 8.5,
              image_path: null,
              translations: { es: { name: "Plato d4", description: "Rico" } },
              allergens: ["gluten", "milk"],
              is_available: true,
            },
          ],
        },
      ],
    });
    expect(fromApi).toEqual({ status: "ok", menu });
  });

  it("idiomas: añade es si falta y el idioma por defecto inactivo cae a es", () => {
    const result = toPreviewPublicMenu({ ...BUSINESS, enabled_languages: ["en"], default_language: "de" }, MENU);
    expect(result.business.enabledLanguages).toEqual(["es", "en"]);
    expect(result.business.defaultLanguage).toBe("es");
  });

  it("a igual posición respeta el orden de la API", () => {
    const result = toPreviewPublicMenu(BUSINESS, {
      categories: [category("x", 0), category("y", 0)],
      dishes: [dish("b", "x", 0), dish("a", "x", 0)],
    });
    expect(result.categories.map((c) => c.id)).toEqual(["x", "y"]);
    expect(result.categories[0]!.dishes.map((d) => d.id)).toEqual(["b", "a"]);
  });

  it("carta vacía o todo oculto → sin categorías", () => {
    expect(toPreviewPublicMenu(BUSINESS, { categories: [], dishes: [] }).categories).toEqual([]);
    const hidden = toPreviewPublicMenu(BUSINESS, {
      categories: [category("c", 0, { is_visible: false })],
      dishes: [dish("d", "c", 0)],
    });
    expect(hidden.categories).toEqual([]);
  });

  it("no muta la entrada", () => {
    const copy = structuredClone(MENU);
    toPreviewPublicMenu(BUSINESS, MENU);
    expect(MENU).toEqual(copy);
  });
});
