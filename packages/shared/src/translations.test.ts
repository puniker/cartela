import { describe, expect, it } from "vitest";

import { categoryTranslationsSchema, dishTranslationsSchema } from "./schemas";
import {
  CATEGORY_TRANSLATION_FIELDS,
  DISH_TRANSLATION_FIELDS,
  filterTranslations,
  isValidTranslations,
} from "./translations";

const dish = (value: unknown) => isValidTranslations(value, DISH_TRANSLATION_FIELDS);
const category = (value: unknown) => isValidTranslations(value, CATEGORY_TRANSLATION_FIELDS);

describe("isValidTranslations (port de private.is_valid_translations)", () => {
  it("acepta lo mínimo: es.name", () => {
    expect(category({ es: { name: "Entrantes" } })).toBe(true);
    expect(dish({ es: { name: "Croquetas" } })).toBe(true);
  });

  it("acepta varios idiomas, campos a null y otros idiomas sin name", () => {
    expect(
      dish({
        es: { name: "Croquetas", description: null },
        en: { description: "Home-made" },
        eu: {},
        it: { name: null },
      }),
    ).toBe(true);
  });

  it("es.name es obligatorio y no puede quedar vacío tras recortar", () => {
    expect(dish({})).toBe(false);
    expect(dish({ en: { name: "Croquettes" } })).toBe(false);
    expect(dish({ es: { name: null } })).toBe(false);
    expect(dish({ es: { name: "   " } })).toBe(false);
    expect(dish({ es: { description: "Sin nombre" } })).toBe(false);
  });

  it("solo objetos", () => {
    expect(dish(null)).toBe(false);
    expect(dish("es")).toBe(false);
    expect(dish([{ name: "x" }])).toBe(false);
    expect(dish({ es: "Croquetas" })).toBe(false);
    expect(dish({ es: { name: "Croquetas" }, en: null })).toBe(false);
    expect(dish({ es: { name: "Croquetas" }, en: ["x"] })).toBe(false);
  });

  it("rechaza idiomas que no son de la app", () => {
    expect(dish({ es: { name: "Croquetas" }, pt: { name: "Croquetes" } })).toBe(false);
    expect(dish({ es: { name: "Croquetas" }, ES: { name: "x" } })).toBe(false);
  });

  it("rechaza campos no permitidos (description no existe en categorías)", () => {
    expect(category({ es: { name: "Entrantes", description: "x" } })).toBe(false);
    expect(dish({ es: { name: "Croquetas", price: "3" } })).toBe(false);
  });

  it("rechaza valores que no son string ni null", () => {
    expect(dish({ es: { name: "Croquetas", description: 3 } })).toBe(false);
    expect(dish({ es: { name: "Croquetas", description: { text: "x" } } })).toBe(false);
  });

  it("límites: name ≤ 150 y description ≤ 1000 caracteres (code points)", () => {
    expect(dish({ es: { name: "a".repeat(150) } })).toBe(true);
    expect(dish({ es: { name: "a".repeat(151) } })).toBe(false);
    expect(dish({ es: { name: "x", description: "a".repeat(1000) } })).toBe(true);
    expect(dish({ es: { name: "x", description: "a".repeat(1001) } })).toBe(false);
    expect(dish({ es: { name: "x" }, en: { name: "a".repeat(151) } })).toBe(false);
    // 150 emojis = 300 unidades UTF-16 pero 150 caracteres, como char_length.
    expect(dish({ es: { name: "🍤".repeat(150) } })).toBe(true);
    expect(dish({ es: { name: "🍤".repeat(151) } })).toBe(false);
  });

  it("una clave __proto__ de JSON no se cuela", () => {
    expect(dish(JSON.parse('{"es":{"name":"x"},"__proto__":{"name":"y"}}'))).toBe(false);
  });
});

describe("esquemas de traducciones", () => {
  it("devuelven translations_invalid como mensaje", () => {
    const result = categoryTranslationsSchema.safeParse({ es: { name: "" } });
    expect(result.success).toBe(false);
    expect(result.error?.issues.map((i) => i.message)).toEqual(["translations_invalid"]);
  });

  it("no modifican los textos válidos", () => {
    const value = { es: { name: " Croquetas ", description: null }, en: { name: "Croquettes" } };
    expect(dishTranslationsSchema.parse(value)).toEqual(value);
  });
});

describe("filterTranslations (private.filter_translations)", () => {
  const translations = { es: { name: "Croquetas" }, en: { name: "Croquettes" }, fr: { name: "Croquettes" } };

  it("deja solo los idiomas indicados", () => {
    expect(filterTranslations(translations, ["es", "en"])).toEqual({
      es: { name: "Croquetas" },
      en: { name: "Croquettes" },
    });
  });

  it("devuelve {} si no queda ninguno", () => {
    expect(filterTranslations(translations, ["de"])).toEqual({});
  });
});
