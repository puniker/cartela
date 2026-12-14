import { describe, expect, it } from "vitest";

import { normalizeAllergenCatalog, normalizePublicMenu, toPrice } from "./normalize";

const business = {
  id: "b1",
  name: "Bar Txoko",
  slug: "bar-txoko",
  logo_path: "b1/logo.png",
  location: "Donostia",
  template_id: "noche",
  primary_color: "#1F4E79",
  default_language: "eu",
  enabled_languages: ["it", "eu", "es", "en"],
};

describe("normalizePublicMenu", () => {
  it("ok: negocio, categorías y platos con camelCase y ordenados por position", () => {
    const result = normalizePublicMenu({
      status: "ok",
      business,
      categories: [
        {
          id: "c2",
          position: 1,
          translations: { es: { name: "Postres" } },
          dishes: [],
        },
        {
          id: "c1",
          position: 0,
          translations: { es: { name: "Pintxos" }, en: { name: "Pintxos" } },
          dishes: [
            {
              id: "d2",
              position: 2,
              price: "3.5",
              image_path: null,
              translations: { es: { name: "B" } },
              allergens: [],
              is_available: false,
            },
            {
              id: "d1",
              position: 0,
              price: 2,
              image_path: "b1/d1/foto.webp",
              translations: { es: { name: "Gilda", description: "Anchoa" } },
              allergens: ["fish", "sulphites", "fish"],
              is_available: true,
            },
          ],
        },
      ],
    });

    expect(result.status).toBe("ok");
    if (result.status !== "ok") return;
    expect(result.menu.business).toEqual({
      id: "b1",
      name: "Bar Txoko",
      slug: "bar-txoko",
      logoPath: "b1/logo.png",
      location: "Donostia",
      templateId: "noche",
      primaryColor: "#1F4E79",
      accentColor: null,
      backgroundColor: null,
      fontFamily: null,
      defaultLanguage: "eu",
      enabledLanguages: ["es", "eu", "en", "it"],
    });
    expect(result.menu.categories.map((c) => c.id)).toEqual(["c1", "c2"]);
    const [d1, d2] = result.menu.categories[0]!.dishes;
    expect(d1).toEqual({
      id: "d1",
      position: 0,
      price: 2,
      imagePath: "b1/d1/foto.webp",
      translations: { es: { name: "Gilda", description: "Anchoa" } },
      allergens: ["fish", "sulphites"],
      soldOut: false,
    });
    expect(d2!.price).toBe(3.5);
    expect(d2!.soldOut).toBe(true);
  });

  it("redirect con slug → redirect (en minúsculas); sin slug → not_found", () => {
    expect(normalizePublicMenu({ status: "redirect", redirect_slug: "Nuevo-Bar" })).toEqual({
      status: "redirect",
      redirectSlug: "nuevo-bar",
    });
    expect(normalizePublicMenu({ status: "redirect" })).toEqual({ status: "not_found" });
  });

  it("unpublished → datos mínimos del negocio en camelCase", () => {
    expect(
      normalizePublicMenu({
        status: "unpublished",
        business: {
          id: "b1",
          name: " Bar Txoko ",
          logo_path: "logos/b1/logo.webp",
          primary_color: "#1F4E79",
          default_language: "eu",
        },
      }),
    ).toEqual({
      status: "unpublished",
      business: {
        id: "b1",
        name: "Bar Txoko",
        logoPath: "logos/b1/logo.webp",
        primaryColor: "#1F4E79",
        defaultLanguage: "eu",
      },
    });
  });

  it("unpublished: opcionales no válidos → null/es; sin id o nombre → not_found", () => {
    expect(
      normalizePublicMenu({
        status: "unpublished",
        business: { id: "b1", name: "Bar", logo_path: "", primary_color: null, default_language: "xx" },
      }),
    ).toEqual({
      status: "unpublished",
      business: { id: "b1", name: "Bar", logoPath: null, primaryColor: "", defaultLanguage: "es" },
    });
    expect(normalizePublicMenu({ status: "unpublished", business: { id: "b1" } })).toEqual({ status: "not_found" });
    expect(normalizePublicMenu({ status: "unpublished" })).toEqual({ status: "not_found" });
  });

  it.each([null, undefined, "x", 3, [], { status: "not_found" }, { status: "raro" }, { status: "ok" }])(
    "%j → not_found",
    (raw) => {
      expect(normalizePublicMenu(raw)).toEqual({ status: "not_found" });
    },
  );

  it("ok sin id/nombre/slug de negocio → not_found", () => {
    expect(normalizePublicMenu({ status: "ok", business: { ...business, name: "  " } })).toEqual({
      status: "not_found",
    });
  });

  it("idiomas: descarta inválidos, añade es y corrige un default no activo", () => {
    const result = normalizePublicMenu({
      status: "ok",
      business: { ...business, enabled_languages: ["xx", "fr"], default_language: "de" },
      categories: [],
    });
    if (result.status !== "ok") throw new Error("esperaba ok");
    expect(result.menu.business.enabledLanguages).toEqual(["es", "fr"]);
    expect(result.menu.business.defaultLanguage).toBe("es");
  });

  it("campos opcionales vacíos → null y categorías/platos sin id se descartan", () => {
    const result = normalizePublicMenu({
      status: "ok",
      business: { ...business, logo_path: "", location: null, template_id: null, primary_color: 5 },
      categories: [{ position: 0, dishes: [] }, "basura", { id: "c1", dishes: [{ price: 1 }, { id: "d1" }] }],
    });
    if (result.status !== "ok") throw new Error("esperaba ok");
    expect(result.menu.business.logoPath).toBeNull();
    expect(result.menu.business.location).toBeNull();
    expect(result.menu.business.templateId).toBe("");
    expect(result.menu.business.primaryColor).toBe("");
    expect(result.menu.categories).toHaveLength(1);
    expect(result.menu.categories[0]!.dishes.map((d) => d.id)).toEqual(["d1"]);
    expect(result.menu.categories[0]!.dishes[0]!.allergens).toEqual([]);
    // Sin `is_available` (o con un valor que no es `false`): disponible.
    expect(result.menu.categories[0]!.dishes[0]!.soldOut).toBe(false);
  });
});

describe("normalizePublicMenu: diseño (acento, fondo y tipografía)", () => {
  function businessOf(extra: Record<string, unknown>) {
    const result = normalizePublicMenu({ status: "ok", business: { ...business, ...extra }, categories: [] });
    if (result.status !== "ok") throw new Error("esperaba ok");
    return result.menu.business;
  }

  it("valores válidos → camelCase, colores en mayúsculas", () => {
    const b = businessOf({ accent_color: "#c2410c", background_color: " #fbf8f2 ", font_family: "rounded" });
    expect(b.accentColor).toBe("#C2410C");
    expect(b.backgroundColor).toBe("#FBF8F2");
    expect(b.fontFamily).toBe("rounded");
  });

  it("nulos o ausentes → null (automático)", () => {
    expect(businessOf({ accent_color: null, background_color: null, font_family: null })).toMatchObject({
      accentColor: null,
      backgroundColor: null,
      fontFamily: null,
    });
    expect(businessOf({})).toMatchObject({ accentColor: null, backgroundColor: null, fontFamily: null });
  });

  it("valores no válidos → null", () => {
    expect(businessOf({ accent_color: "rojo", background_color: "#FFF", font_family: "comic" })).toMatchObject({
      accentColor: null,
      backgroundColor: null,
      fontFamily: null,
    });
    expect(businessOf({ accent_color: 123, background_color: ["#FFFFFF"], font_family: "SERIF" })).toMatchObject({
      accentColor: null,
      backgroundColor: null,
      fontFamily: null,
    });
  });
});

describe("toPrice", () => {
  it.each([
    [12.5, 12.5],
    ["9.90", 9.9],
    [0, 0],
    [null, null],
    [undefined, null],
    ["", null],
    ["abc", null],
    [-1, null],
    [Number.NaN, null],
  ])("%j → %j", (input, expected) => {
    expect(toPrice(input)).toBe(expected);
  });
});

describe("normalizeAllergenCatalog", () => {
  it("ordena por position y conserva solo idiomas válidos con texto", () => {
    expect(
      normalizeAllergenCatalog([
        { code: "milk", position: 6, texts: { es: "Leche", en: "Milk", xx: "?", fr: "" } },
        { code: "gluten", position: 0, texts: { es: "Gluten" } },
        { code: "", position: 1, texts: {} },
        null,
      ]),
    ).toEqual([
      { code: "gluten", position: 0, texts: { es: "Gluten" } },
      { code: "milk", position: 6, texts: { es: "Leche", en: "Milk" } },
    ]);
    expect(normalizeAllergenCatalog(null)).toEqual([]);
  });
});
