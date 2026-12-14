import { describe, expect, it } from "vitest";

import { categoryIconFor, normalizeCategoryName } from "./category-icons";

describe("normalizeCategoryName", () => {
  it("minúsculas, sin tildes y con los signos como espacios", () => {
    expect(normalizeCategoryName("  Cócteles & Gin-Tonic ")).toBe("cocteles gin tonic");
    expect(normalizeCategoryName("Pingüino ÑAM")).toBe("pinguino nam");
  });
});

describe("categoryIconFor (spec rediseno-v4 D8)", () => {
  it.each([
    ["Cócteles de autor", "cocktail", "drink"],
    ["Combinados", "cocktail", "drink"],
    ["Gin tonic", "gin", "drink"],
    ["Gin & tonic", "gin", "drink"],
    ["Vermut de grifo", "vermouth", "drink"],
    ["Vermú", "vermouth", "drink"],
    ["Sin alcohol", "alcohol-free", "drink"],
    ["Cervezas sin alcohol", "alcohol-free", "drink"],
    ["Cervezas", "beer", "drink"],
    ["Cañas y sidra", "beer", "drink"],
    ["Vinos", "wine", "drink"],
    ["Carta de vinos", "wine", "drink"],
    ["Copas y licores", "spirits", "drink"],
    ["Zumos naturales", "juice", "drink"],
    ["Batidos", "juice", "drink"],
    ["Refrescos", "soft-drink", "drink"],
    ["Cafés", "coffee", "drink"],
    ["Café", "coffee", "drink"],
    ["Tés e infusiones", "tea", "drink"],
    ["Desayunos", "breakfast", "food"],
    ["Tostadas", "toast", "food"],
    ["Bollería", "pastry", "food"],
    ["Dulces", "pastry", "food"],
    ["Bowls", "bowl", "food"],
    ["Postres", "dessert", "food"],
    ["Pintxos", "pintxos", "food"],
    ["Pinchos", "pintxos", "food"],
    ["Para picar", "nibbles", "food"],
    ["Tapas", "nibbles", "food"],
    ["Raciones", "portions", "food"],
    ["Entrantes", "starters", "food"],
    ["Sopas y cremas", "soup", "food"],
    ["Ensaladas", "salad", "food"],
    ["De la huerta", "salad", "food"],
    ["Arroces", "rice", "food"],
    ["Carnes", "meat", "food"],
    ["Pescados", "fish", "food"],
    ["Mariscos", "seafood", "food"],
    ["Del mar", "seafood", "food"],
    ["Huevos rotos", "eggs", "food"],
    ["Bocadillos", "sandwich", "food"],
    ["Hamburguesas", "burger", "food"],
    ["Pizzas", "pizza", "food"],
    ["Menú infantil", "kids", "food"],
  ] as const)("«%s» → %s (%s)", (name, icon, kind) => {
    expect(categoryIconFor(name)).toEqual({ icon, kind });
  });

  it("palabras completas: «vinagreta» no es vino, «ronda» no es ron, «tea» dentro de otra palabra tampoco", () => {
    expect(categoryIconFor("Vinagretas").icon).toBe("generic");
    expect(categoryIconFor("La ronda").icon).toBe("generic");
    expect(categoryIconFor("Gintonería").icon).toBe("gin");
    expect(categoryIconFor("Teatro").icon).toBe("generic");
  });

  it("sin coincidencias o vacío: el genérico (comida)", () => {
    expect(categoryIconFor("Especialidades de la casa")).toEqual({ icon: "generic", kind: "food" });
    expect(categoryIconFor("")).toEqual({ icon: "generic", kind: "food" });
    expect(categoryIconFor("   ")).toEqual({ icon: "generic", kind: "food" });
  });
});
