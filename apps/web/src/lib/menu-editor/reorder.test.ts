import { describe, expect, it } from "vitest";

import {
  applyOrder,
  isSameIdSet,
  moveById,
  moveItem,
  positionAnnouncement,
  targetIndex,
  withPositions,
} from "./reorder";

const items = [
  { id: "a", position: 0 },
  { id: "b", position: 1 },
  { id: "c", position: 2 },
  { id: "d", position: 3 },
];
const ids = (list: { id: string }[]) => list.map((i) => i.id);

describe("moveItem", () => {
  it("mueve hacia abajo y hacia arriba sin mutar el original", () => {
    expect(moveItem(["a", "b", "c", "d"], 0, 2)).toEqual(["b", "c", "a", "d"]);
    expect(moveItem(["a", "b", "c", "d"], 3, 1)).toEqual(["a", "d", "b", "c"]);
    const original = ["a", "b"];
    moveItem(original, 0, 1);
    expect(original).toEqual(["a", "b"]);
  });

  it("ignora índices fuera de rango o iguales", () => {
    expect(moveItem(["a", "b"], -1, 1)).toEqual(["a", "b"]);
    expect(moveItem(["a", "b"], 0, 5)).toEqual(["a", "b"]);
    expect(moveItem(["a", "b"], 1, 1)).toEqual(["a", "b"]);
  });
});

describe("targetIndex", () => {
  it("no permite subir el primero ni bajar el último", () => {
    expect(targetIndex(4, 0, "up")).toBeNull();
    expect(targetIndex(4, 3, "down")).toBeNull();
    expect(targetIndex(4, 1, "up")).toBe(0);
    expect(targetIndex(4, 1, "down")).toBe(2);
    expect(targetIndex(4, -1, "down")).toBeNull();
  });
});

describe("moveById", () => {
  it("devuelve la lista nueva y el índice destino", () => {
    const result = moveById(items, "c", "up");
    expect(result && ids(result.list)).toEqual(["a", "c", "b", "d"]);
    expect(result?.index).toBe(1);
  });

  it("null en los extremos o si el id no existe", () => {
    expect(moveById(items, "a", "up")).toBeNull();
    expect(moveById(items, "d", "down")).toBeNull();
    expect(moveById(items, "zz", "down")).toBeNull();
  });
});

describe("applyOrder", () => {
  it("ordena según los ids y deja al final los que faltan", () => {
    expect(ids(applyOrder(items, ["c", "a"]))).toEqual(["c", "a", "b", "d"]);
    expect(ids(applyOrder(items, ["d", "c", "b", "a"]))).toEqual(["d", "c", "b", "a"]);
  });
});

describe("withPositions", () => {
  it("recalcula position desde 0 según el orden", () => {
    const moved = moveItem(items, 0, 3);
    expect(withPositions(moved).map((i) => [i.id, i.position])).toEqual([
      ["b", 0],
      ["c", 1],
      ["d", 2],
      ["a", 3],
    ]);
  });
});

describe("isSameIdSet", () => {
  it("exige la misma permutación", () => {
    expect(isSameIdSet(items, ["d", "c", "b", "a"])).toBe(true);
    expect(isSameIdSet(items, ["a", "b", "c"])).toBe(false);
    expect(isSameIdSet(items, ["a", "a", "b", "c"])).toBe(false);
    expect(isSameIdSet(items, ["a", "b", "c", "x"])).toBe(false);
  });
});

describe("positionAnnouncement", () => {
  it("anuncia la posición en base 1", () => {
    expect(positionAnnouncement("Croquetas de jamón", 1, 7)).toBe("Croquetas de jamón, posición 2 de 7");
  });
});
