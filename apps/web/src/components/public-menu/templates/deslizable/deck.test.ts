import { describe, expect, it } from "vitest";

import { APP_LANGUAGES } from "@cartela/shared/languages";

import { fillText } from "../../shared/text-helpers";
import {
  categoryAt,
  categoryStarts,
  clampIndex,
  dragTarget,
  indexFromScroll,
  nameScale,
  positionAt,
  slideCount,
  slideNumber,
} from "./deck";
import { DESLIZABLE_TEXTS, getDeslizableTexts } from "./texts";

// Tres categorías: 3, 1 y 2 platos → fichas 0-2, 3, 4-5 y la de cierre (6).
const COUNTS = [3, 1, 2];

describe("pista de fichas", () => {
  it("cuenta los platos más la ficha de cierre", () => {
    expect(slideCount(COUNTS)).toBe(7);
    expect(slideCount([1])).toBe(2);
    expect(slideCount([])).toBe(1);
  });

  it("sabe dónde empieza cada categoría (destino de las pestañas)", () => {
    expect(categoryStarts(COUNTS)).toEqual([0, 3, 4]);
    expect(categoryStarts([1])).toEqual([0]);
  });

  it("da la posición dentro de la categoría", () => {
    expect(positionAt(0, COUNTS)).toEqual({ category: 0, current: 1, total: 3 });
    expect(positionAt(2, COUNTS)).toEqual({ category: 0, current: 3, total: 3 });
    // Tras la última ficha de una categoría viene la primera de la siguiente.
    expect(positionAt(3, COUNTS)).toEqual({ category: 1, current: 1, total: 1 });
    expect(positionAt(4, COUNTS)).toEqual({ category: 2, current: 1, total: 2 });
    expect(positionAt(5, COUNTS)).toEqual({ category: 2, current: 2, total: 2 });
  });

  it("la ficha de cierre no tiene posición y mantiene activa la última categoría", () => {
    expect(positionAt(6, COUNTS)).toBeNull();
    expect(categoryAt(6, COUNTS)).toBe(2);
    expect(categoryAt(3, COUNTS)).toBe(1);
    expect(categoryAt(0, [])).toBe(-1);
  });

  it("funciona con una sola categoría y un solo plato", () => {
    expect(positionAt(0, [1])).toEqual({ category: 0, current: 1, total: 1 });
    expect(positionAt(1, [1])).toBeNull();
    expect(categoryAt(1, [1])).toBe(0);
  });

  it("acota los índices", () => {
    expect(clampIndex(-1, 7)).toBe(0);
    expect(clampIndex(9, 7)).toBe(6);
    expect(clampIndex(2.7, 7)).toBe(2);
    expect(clampIndex(Number.NaN, 7)).toBe(0);
    expect(clampIndex(3, 0)).toBe(0);
  });
});

describe("ficha activa según el desplazamiento", () => {
  it("redondea a la ficha más cercana", () => {
    expect(indexFromScroll(0, 390, 7)).toBe(0);
    expect(indexFromScroll(194, 390, 7)).toBe(0);
    expect(indexFromScroll(196, 390, 7)).toBe(1);
    expect(indexFromScroll(780, 390, 7)).toBe(2);
    expect(indexFromScroll(779.5, 390, 7)).toBe(2);
  });

  it("tolera rebotes, valores fuera de rango y anchos nulos", () => {
    expect(indexFromScroll(-30, 390, 7)).toBe(0);
    expect(indexFromScroll(99_999, 390, 7)).toBe(6);
    expect(indexFromScroll(500, 0, 7)).toBe(0);
  });
});

describe("arrastre con ratón", () => {
  it("pasa a la siguiente o la anterior solo si supera el umbral", () => {
    expect(dragTarget(2, -60, 7)).toBe(3);
    expect(dragTarget(2, 60, 7)).toBe(1);
    expect(dragTarget(2, -20, 7)).toBe(2);
    expect(dragTarget(0, 80, 7)).toBe(0);
    expect(dragTarget(6, -80, 7)).toBe(6);
  });
});

describe("presentación", () => {
  it("reduce el nombre según su longitud", () => {
    expect(nameScale("Gildas")).toBe("xl");
    expect(nameScale("Pimientos de Padrón")).toBe("lg");
    expect(nameScale("Croquetas caseras de jamón ibérico con alioli")).toBe("md");
  });

  it("numera las fichas con dos cifras", () => {
    expect(slideNumber(3)).toBe("03");
    expect(slideNumber(12)).toBe("12");
  });
});

describe("textos propios", () => {
  it("están completos en los 8 idiomas", () => {
    for (const lang of APP_LANGUAGES) {
      const texts = DESLIZABLE_TEXTS[lang];
      for (const value of Object.values(texts)) expect(value.trim()).not.toBe("");
      expect(texts.dishPosition).toContain("{current}");
      expect(texts.dishPosition).toContain("{total}");
    }
  });

  it("rellenan la posición del plato", () => {
    expect(fillText(getDeslizableTexts("es").dishPosition, { current: 3, total: 9 })).toBe("Plato 3 de 9");
    expect(fillText(getDeslizableTexts("en").dishPosition, { current: 1, total: 2 })).toBe("Dish 1 of 2");
  });
});
