import { describe, expect, it } from "vitest";

import { categoryHref, dishHref, MENU_LANGUAGES_PATH, newDishHref } from "./routes";

describe("rutas del editor", () => {
  it("construye las rutas", () => {
    expect(MENU_LANGUAGES_PATH).toBe("/panel/carta/idiomas");
    expect(categoryHref("c1")).toBe("/panel/carta?categoria=c1");
    expect(dishHref("d1")).toBe("/panel/carta/platos/d1");
    expect(dishHref("d1", "fr")).toBe("/panel/carta/platos/d1?idioma=fr");
    expect(dishHref("d1", "es")).toBe("/panel/carta/platos/d1");
    expect(newDishHref()).toBe("/panel/carta/platos/nuevo");
    expect(newDishHref("c1")).toBe("/panel/carta/platos/nuevo?categoria=c1");
  });
});
