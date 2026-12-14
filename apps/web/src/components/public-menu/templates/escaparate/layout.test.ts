import { APP_LANGUAGES } from "@cartela/shared/languages";
import { describe, expect, it } from "vitest";

import type { DishView } from "@/lib/public-menu/view-model";

import { cardLayout, categoryCover, initialOf } from "./layout";
import { ESCAPARATE_TEXTS, getEscaparateTexts } from "./texts";

function dish(id: string, imageUrl: string | null): DishView {
  return {
    id,
    name: { text: id, lang: "es", isFallback: false },
    description: null,
    price: "8,50 €",
    isMarketPrice: false,
    imageUrl,
    allergens: [],
  };
}

describe("categoryCover", () => {
  it("elige la foto del primer plato que la tenga", () => {
    expect(categoryCover({ dishes: [dish("a", null), dish("b", "https://x/b.webp"), dish("c", "https://x/c.webp")] })).toBe(
      "https://x/b.webp",
    );
  });

  it("sin fotos → null (bloque de color)", () => {
    expect(categoryCover({ dishes: [dish("a", null), dish("b", null)] })).toBeNull();
    expect(categoryCover({ dishes: [] })).toBeNull();
  });
});

describe("cardLayout", () => {
  /** Filas de la rejilla de 2 columnas en móvil: no debe quedar ningún hueco. */
  function rows(total: number): number[][] {
    const out: number[][] = [];
    let row: number[] = [];
    for (let i = 0; i < total; i++) {
      if (cardLayout(i, total).wide) {
        expect(row).toEqual([]);
        out.push([i]);
      } else {
        row.push(i);
        if (row.length === 2) {
          out.push(row);
          row = [];
        }
      }
    }
    expect(row).toEqual([]);
    return out;
  }

  it("la primera destaca y la rejilla queda completa con cualquier número de categorías", () => {
    for (let total = 2; total <= 12; total++) {
      expect(cardLayout(0, total).wide).toBe(true);
      rows(total);
    }
    expect(rows(4)).toEqual([[0], [1, 2], [3]]);
    expect(rows(5)).toEqual([[0], [1, 2], [3, 4]]);
  });

  it("alterna color y tinte en damero", () => {
    expect([1, 2, 3, 4].map((i) => cardLayout(i, 5).tone)).toEqual(["soft", "primary", "primary", "soft"]);
    expect(cardLayout(0, 5).tone).toBe("primary");
  });
});

describe("initialOf", () => {
  it("primera letra en mayúscula, también con acentos y emojis", () => {
    expect(initialOf("  ensaladas")).toBe("E");
    expect(initialOf("ñoquis")).toBe("Ñ");
    expect(initialOf("🍷 Vinos")).toBe("🍷");
    expect(initialOf("")).toBe("");
  });
});

describe("textos propios", () => {
  it("están en los 8 idiomas y no vacíos", () => {
    for (const lang of APP_LANGUAGES) {
      expect(ESCAPARATE_TEXTS[lang]?.menuHeading.trim()).toBeTruthy();
      expect(getEscaparateTexts(lang)).toBe(ESCAPARATE_TEXTS[lang]);
    }
  });
});
