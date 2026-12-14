import { describe, expect, it } from "vitest";

import {
  HISTORY_KEY,
  cardAnchorId,
  categoryViewId,
  closeAction,
  dishViewId,
  historyEntry,
  pushedFrom,
  rowAnchorId,
  viewChain,
  viewHash,
  viewIdFromHash,
  viewTitleId,
} from "./navigation";

const CAT = "3f2a8c1e-0000-4000-8000-000000000001";
const DISH = "9b1d2e3f-0000-4000-8000-000000000002";

/** Árbol de vistas de prueba: una categoría con un plato y una ficha suelta (carta de una categoría). */
const PARENTS: Record<string, string | null> = {
  [`c-${CAT}`]: null,
  [`p-${DISH}`]: `c-${CAT}`,
  "p-solo": null,
};
const parentOf = (id: string) => (Object.hasOwn(PARENTS, id) ? PARENTS[id] : undefined);

describe("ids y anclas", () => {
  it("usa los prefijos del contrato", () => {
    expect(categoryViewId(CAT)).toBe(`c-${CAT}`);
    expect(dishViewId(DISH)).toBe(`p-${DISH}`);
    expect(cardAnchorId(CAT)).toBe(`k-${CAT}`);
    expect(rowAnchorId(DISH)).toBe(`r-${DISH}`);
    expect(viewTitleId(`c-${CAT}`)).toBe(`c-${CAT}-t`);
    expect(viewHash(`p-${DISH}`)).toBe(`#p-${DISH}`);
    expect(viewHash(null)).toBe("");
  });
});

describe("viewIdFromHash", () => {
  it("reconoce categorías y fichas, con o sin #", () => {
    expect(viewIdFromHash(`#c-${CAT}`)).toBe(`c-${CAT}`);
    expect(viewIdFromHash(`p-${DISH}`)).toBe(`p-${DISH}`);
  });

  it("decodifica el hash", () => {
    expect(viewIdFromHash("#c-%61bc")).toBe("c-abc");
  });

  it("devuelve null para la portada y hashes ajenos o mal formados", () => {
    for (const hash of ["", "#", "#carta", `#k-${CAT}`, `#r-${DISH}`, "#cat-1", "#c-", "#c-a b", "#c-%E0%A4%A", '#c-x"]']) {
      expect(viewIdFromHash(hash)).toBeNull();
    }
  });
});

describe("viewChain", () => {
  it("portada sin vista", () => {
    expect(viewChain(null, parentOf)).toEqual([]);
  });

  it("categoría sola", () => {
    expect(viewChain(`c-${CAT}`, parentOf)).toEqual([`c-${CAT}`]);
  });

  it("ficha encima de su categoría (también en un enlace profundo)", () => {
    expect(viewChain(`p-${DISH}`, parentOf)).toEqual([`c-${CAT}`, `p-${DISH}`]);
  });

  it("ficha de una carta de una sola categoría, sobre la portada", () => {
    expect(viewChain("p-solo", parentOf)).toEqual(["p-solo"]);
  });

  it("vista inexistente (hash antiguo, plato borrado, nuevo montaje) → portada", () => {
    expect(viewChain("c-borrada", parentOf)).toEqual([]);
    expect(viewChain("p-huerfano", (id) => (id === "p-huerfano" ? "c-borrada" : undefined))).toEqual([]);
  });

  it("corta ciclos", () => {
    expect(viewChain("c-a", (id) => (id === "c-a" ? "c-b" : "c-a"))).toEqual([]);
  });
});

describe("historial", () => {
  it("marca las entradas empujadas con la vista de origen", () => {
    expect(historyEntry(null)).toEqual({ [HISTORY_KEY]: "" });
    expect(pushedFrom(historyEntry(`c-${CAT}`))).toBe(`c-${CAT}`);
  });

  it("ignora estados ajenos (Next, null, otros tipos)", () => {
    expect(pushedFrom(null)).toBeNull();
    expect(pushedFrom(undefined)).toBeNull();
    expect(pushedFrom("x")).toBeNull();
    expect(pushedFrom({ __NA: true })).toBeNull();
    expect(pushedFrom({ [HISTORY_KEY]: 3 })).toBeNull();
  });

  it("conserva la marca junto al estado de Next", () => {
    expect(pushedFrom({ __NA: true, ...historyEntry("") })).toBe("");
  });
});

describe("closeAction", () => {
  it("nada abierto → null", () => {
    expect(closeAction([], historyEntry(null))).toBeNull();
  });

  it("categoría abierta desde la portada → atrás", () => {
    expect(closeAction([`c-${CAT}`], historyEntry(null))).toEqual({ type: "back" });
  });

  it("ficha abierta desde su categoría → atrás", () => {
    expect(closeAction([`c-${CAT}`, `p-${DISH}`], historyEntry(`c-${CAT}`))).toEqual({ type: "back" });
  });

  it("enlace profundo a una ficha → sustituye por su categoría, luego por la portada", () => {
    expect(closeAction([`c-${CAT}`, `p-${DISH}`], null)).toEqual({ type: "replace", hash: `#c-${CAT}` });
    expect(closeAction([`c-${CAT}`], null)).toEqual({ type: "replace", hash: "" });
  });

  it("entrada de otro origen (montaje anterior en la vista previa) → sustituye", () => {
    expect(closeAction([`c-${CAT}`, `p-${DISH}`], historyEntry(null))).toEqual({
      type: "replace",
      hash: `#c-${CAT}`,
    });
    expect(closeAction([`c-${CAT}`], historyEntry("c-otra"))).toEqual({ type: "replace", hash: "" });
  });
});
