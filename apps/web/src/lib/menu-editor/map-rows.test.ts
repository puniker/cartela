import { describe, expect, it } from "vitest";

import { mapAllergenOptions, mapMenuRows } from "./map-rows";

describe("mapMenuRows", () => {
  it("agrupa y ordena categorías y platos por position", () => {
    const menu = mapMenuRows(
      [
        { id: "c2", position: 1, is_visible: false, translations: { es: { name: "Bebidas" } } },
        { id: "c1", position: 0, is_visible: true, translations: { es: { name: "Pintxos" }, xx: { name: "?" } } },
      ],
      [
        {
          id: "d2",
          category_id: "c1",
          position: 1,
          price: "3.00",
          image_path: null,
          is_available: false,
          sold_out_at: "2026-12-11T13:10:00.000Z",
          translations: { es: { name: "Tortilla" } },
          allergen_codes: ["milk", "eggs"],
        },
        {
          id: "d1",
          category_id: "c1",
          position: 0,
          price: 2.5,
          image_path: "dish-images/b/d1/foto.jpg",
          is_available: true,
          translations: { es: { name: "Gilda" } },
          allergen_codes: ["fish", "desconocido"],
        },
        { id: "dx", category_id: "huérfana", position: 0, price: null, image_path: null, is_available: true, translations: {} },
      ],
    );
    expect(menu.map((c) => c.id)).toEqual(["c1", "c2"]);
    expect(menu[0]?.translations).toEqual({ es: { name: "Pintxos" } });
    expect(menu[0]?.dishes.map((d) => d.id)).toEqual(["d1", "d2"]);
    expect(menu[0]?.dishes[0]).toMatchObject({ price: 2.5, imagePath: "dish-images/b/d1/foto.jpg", allergens: ["fish"] });
    expect(menu[0]?.dishes[0]?.soldOutAt).toBeNull();
    expect(menu[0]?.dishes[1]).toMatchObject({
      price: 3,
      isAvailable: false,
      soldOutAt: "2026-12-11T13:10:00.000Z",
      allergens: ["eggs", "milk"],
    });
    expect(menu[1]).toMatchObject({ isVisible: false, dishes: [] });
  });
});

describe("mapAllergenOptions", () => {
  it("usa el texto fijo en castellano y el orden oficial", () => {
    expect(
      mapAllergenOptions([
        { code: "milk", position: 7, texts: { es: "Leche", en: "Milk" } },
        { code: "gluten", position: 1, texts: { es: "Gluten" } },
        { code: "raro", position: 0, texts: { es: "Raro" } },
        { code: "fish", position: 4, texts: null },
      ]),
    ).toEqual([
      { code: "gluten", label: "Gluten", texts: { es: "Gluten" } },
      { code: "fish", label: "fish", texts: {} },
      { code: "milk", label: "Leche", texts: { es: "Leche", en: "Milk" } },
    ]);
  });
});
