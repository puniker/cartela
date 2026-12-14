import { describe, expect, it } from "vitest";

import {
  categoryName,
  categoryStatsLabel,
  deleteCategoryDescription,
  dishCountLabel,
  dishName,
  menuSummaryLabel,
  resultCountLabel,
  soldOutCountLabel,
} from "./labels";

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

  it("resume la carta, las categorías y los resultados", () => {
    expect(menuSummaryLabel(6, 32)).toBe("6 categorías · 32 platos");
    expect(menuSummaryLabel(1, 1)).toBe("1 categoría · 1 plato");
    expect(categoryStatsLabel(7, 2)).toBe("7 platos · 2 agotados");
    expect(categoryStatsLabel(7, 0)).toBe("7 platos");
    expect(soldOutCountLabel(1)).toBe("1 agotado");
    expect(resultCountLabel(0)).toBe("Ningún resultado");
    expect(resultCountLabel(1)).toBe("1 resultado");
    expect(resultCountLabel(2)).toBe("2 resultados");
  });
});
