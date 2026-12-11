import { describe, expect, it } from "vitest";

import { categoryName, deleteCategoryDescription, dishCountLabel, dishName } from "./labels";

describe("labels", () => {
  it("usa el nombre en castellano con reserva", () => {
    expect(dishName({ translations: { es: { name: " Gilda " }, en: { name: "Gilda" } } })).toBe("Gilda");
    expect(dishName({ translations: { en: { name: "Only" } } })).toBe("Plato sin nombre");
    expect(categoryName({ translations: {} })).toBe("Categoría sin nombre");
  });

  it("cuenta platos y explica el borrado", () => {
    expect(dishCountLabel(1)).toBe("1 plato");
    expect(dishCountLabel(0)).toBe("0 platos");
    expect(deleteCategoryDescription(6)).toMatch(/^Se borrarán también sus 6 platos\./);
    expect(deleteCategoryDescription(1)).toMatch(/^Se borrará también su plato\./);
    expect(deleteCategoryDescription(0)).toMatch(/^No tiene platos\./);
  });
});
