import { describe, expect, it } from "vitest";

import { countSoldOut, searchMenuDishes, soldOutDishes } from "./sold-out";

function dish(id: string, name: string, soldOutAt: string | null | false) {
  return {
    id,
    isAvailable: soldOutAt === false,
    soldOutAt: soldOutAt === false ? null : soldOutAt,
    translations: { es: { name }, en: { name: `${name} EN` } },
  };
}

const raciones = {
  id: "c1",
  translations: { es: { name: "Raciones" } },
  dishes: [
    dish("d1", "Pulpo a la gallega", "2026-12-11T13:10:00.000Z"),
    dish("d2", "Gambas al ajillo", "2026-12-11T12:25:00.000Z"),
    dish("d3", "Croquetas", false),
  ],
};
const pintxos = {
  id: "c2",
  translations: { es: { name: "Pintxos" } },
  dishes: [dish("d4", "Pintxo de pulpo", null), dish("d5", "Gilda", "2026-12-11T14:00:00.000Z")],
};

describe("soldOutDishes", () => {
  it("lista los agotados, el más reciente primero y los que no tienen hora al final", () => {
    const list = soldOutDishes([raciones, pintxos]);
    expect(list.map((e) => e.dish.id)).toEqual(["d5", "d1", "d2", "d4"]);
    expect(list[0]?.category.id).toBe("c2");
  });

  it("vacío si no hay nada agotado", () => {
    expect(soldOutDishes([{ ...raciones, dishes: [dish("x", "X", false)] }])).toEqual([]);
  });
});

describe("countSoldOut", () => {
  it("cuenta los no disponibles", () => {
    expect(countSoldOut([...raciones.dishes, ...pintxos.dishes])).toBe(4);
    expect(countSoldOut([])).toBe(0);
  });
});

describe("searchMenuDishes", () => {
  it("busca sin tildes en cualquier idioma y respeta el orden de la carta", () => {
    expect(searchMenuDishes([raciones, pintxos], "PULPO").map((e) => e.dish.id)).toEqual(["d1", "d4"]);
    expect(searchMenuDishes([raciones, pintxos], "croquetas en").map((e) => e.dish.id)).toEqual(["d3"]);
  });

  it("sin texto no devuelve nada y acota con el límite", () => {
    expect(searchMenuDishes([raciones, pintxos], "  ")).toEqual([]);
    expect(searchMenuDishes([raciones, pintxos], "a", 2)).toHaveLength(2);
  });
});
