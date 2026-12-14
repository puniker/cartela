import { describe, expect, it } from "vitest";

import {
  allergenCountLabel,
  dishToFormValues,
  errorFieldLabel,
  errorSummaryTitle,
  firstErrorKey,
  missingDataLabel,
  orderedErrorKeys,
  normalizeDishFormValues,
  validateDishForm,
  type DishFormValues,
} from "./dish-form";
import { toFormTranslations } from "./translations";
import type { EditorDish } from "./types";

const CATEGORY = "3f2b8a6e-6d1c-4f7e-9a51-0c2d4e6f8a10";

function values(overrides: Partial<DishFormValues> = {}): DishFormValues {
  return {
    translations: toFormTranslations({ es: { name: "Croquetas", description: "Caseras" } }),
    price: "9,50",
    marketPrice: false,
    categoryId: CATEGORY,
    allergens: ["milk", "gluten"],
    isAvailable: true,
    ...overrides,
  };
}

describe("validateDishForm", () => {
  it("devuelve los datos listos para guardar", () => {
    const result = validateDishForm(values());
    expect(result).toEqual({
      ok: true,
      data: {
        translations: { es: { name: "Croquetas", description: "Caseras" } },
        price: 9.5,
        categoryId: CATEGORY,
        allergens: ["gluten", "milk"], // orden oficial
        isAvailable: true,
      },
    });
  });

  it("acepta precio con punto, euros y miles", () => {
    const r1 = validateDishForm(values({ price: "12.5 €" }));
    expect(r1.ok && r1.data.price).toBe(12.5);
    const r2 = validateDishForm(values({ price: "1.234,50" }));
    expect(r2.ok && r2.data.price).toBe(1234.5);
    const r3 = validateDishForm(values({ price: "0" }));
    expect(r3.ok && r3.data.price).toBe(0);
  });

  it("precio vacío sin marcar «según mercado» es un error (no un olvido silencioso)", () => {
    const result = validateDishForm(values({ price: "  " }));
    expect(result.ok).toBe(false);
    expect(!result.ok && result.fieldErrors.price).toMatch(/según mercado/);
  });

  it("«según mercado» guarda null aunque haya texto en el precio", () => {
    const result = validateDishForm(values({ price: "abc", marketPrice: true }));
    expect(result.ok && result.data.price).toBeNull();
  });

  it("rechaza precios no válidos", () => {
    for (const price of ["-3", "12,555", "doce", "100000000"]) {
      const result = validateDishForm(values({ price }));
      expect(result.ok, price).toBe(false);
    }
  });

  it("exige nombre en castellano y aplica límites", () => {
    const translations = toFormTranslations({ en: { name: "Croquettes" } });
    translations.en.description = "x".repeat(1001);
    const result = validateDishForm(values({ translations }));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(Object.keys(result.fieldErrors).sort()).toEqual(["en.description", "es.name"]);
      expect(firstErrorKey(result.fieldErrors)).toBe("es.name");
    }
  });

  it("valida categoría y alérgenos", () => {
    const result = validateDishForm(values({ categoryId: "nope", allergens: ["gluten", "pizza"] }));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.fieldErrors.categoryId).toBeDefined();
      expect(result.fieldErrors.allergens).toBeDefined();
      expect(firstErrorKey(result.fieldErrors)).toBe("categoryId");
    }
  });

  it("deduplica alérgenos", () => {
    const result = validateDishForm(values({ allergens: ["eggs", "eggs", "fish"] }));
    expect(result.ok && result.data.allergens).toEqual(["eggs", "fish"]);
  });
});

describe("normalizeDishFormValues", () => {
  it("coerciona entradas no confiables", () => {
    const v = normalizeDishFormValues({
      translations: { es: { name: "Pan" } },
      price: 5,
      marketPrice: "true",
      categoryId: CATEGORY,
      allergens: ["gluten", 7, null],
      isAvailable: undefined,
    });
    expect(v.price).toBe("");
    expect(v.marketPrice).toBe(false);
    expect(v.allergens).toEqual(["gluten"]);
    expect(v.isAvailable).toBe(true);
    expect(v.translations.es.name).toBe("Pan");
    expect(normalizeDishFormValues(null).categoryId).toBe("");
  });
});

describe("dishToFormValues", () => {
  it("plato nuevo: vacío, disponible y en la categoría indicada", () => {
    const v = dishToFormValues(null, CATEGORY);
    expect(v).toMatchObject({ price: "", marketPrice: false, categoryId: CATEGORY, allergens: [], isAvailable: true });
  });

  it("plato existente: precio con coma y «según mercado» si es null", () => {
    const dish: EditorDish = {
      id: "d1",
      categoryId: CATEGORY,
      position: 0,
      price: 12.5,
      imagePath: null,
      isAvailable: false,
      soldOutAt: null,
      translations: { es: { name: "Pulpo" } },
      allergens: ["molluscs"],
    };
    expect(dishToFormValues(dish, "otra")).toMatchObject({
      price: "12,50",
      marketPrice: false,
      categoryId: CATEGORY,
      isAvailable: false,
      allergens: ["molluscs"],
    });
    expect(dishToFormValues({ ...dish, price: null }, CATEGORY)).toMatchObject({ price: "", marketPrice: true });
  });
});

describe("allergenCountLabel", () => {
  it("resume la selección", () => {
    expect(allergenCountLabel(0)).toBe("Sin alérgenos marcados");
    expect(allergenCountLabel(1)).toBe("1 alérgeno marcado");
    expect(allergenCountLabel(3)).toBe("3 alérgenos marcados");
  });
});

describe("idiomas inactivos", () => {
  // El negocio solo tiene activos es y en: las pestañas no muestran fr ni de, pero el plato
  // ya tenía esas traducciones guardadas de cuando estaban activos.
  const dish: EditorDish = {
    id: "d1",
    categoryId: CATEGORY,
    position: 0,
    price: 9.5,
    imagePath: null,
    isAvailable: true,
    soldOutAt: null,
    translations: {
      es: { name: "Croquetas", description: "Caseras" },
      en: { name: "Croquettes" },
      fr: { name: "Croquettes", description: "Maison" },
      de: { name: "Kroketten" },
    },
    allergens: ["gluten"],
  };

  it("editar los idiomas activos conserva las traducciones de los inactivos al guardar", () => {
    // Lo que hace el editor: parte del plato y solo cambia campos de las pestañas visibles.
    const form = dishToFormValues(dish, CATEGORY);
    const edited: DishFormValues = {
      ...form,
      translations: {
        ...form.translations,
        es: { ...form.translations.es, name: "Croquetas de jamón" },
        en: { ...form.translations.en, description: "Homemade" },
      },
    };

    // Cliente (validación previa) y servidor (la action normaliza lo recibido y vuelve a validar).
    const client = validateDishForm(edited);
    const server = validateDishForm(normalizeDishFormValues(JSON.parse(JSON.stringify(edited))));

    for (const result of [client, server]) {
      expect(result.ok).toBe(true);
      if (!result.ok) continue;
      expect(result.data.translations).toEqual({
        es: { name: "Croquetas de jamón", description: "Caseras" },
        en: { name: "Croquettes", description: "Homemade" },
        fr: { name: "Croquettes", description: "Maison" },
        de: { name: "Kroketten" },
      });
    }
  });

  it("guardar sin tocar nada no cambia ninguna traducción", () => {
    const result = validateDishForm(dishToFormValues(dish, CATEGORY));
    expect(result.ok && result.data.translations).toEqual(dish.translations);
  });
});

describe("resumen de errores", () => {
  it("nombra los campos en castellano y en el orden del formulario", () => {
    expect(errorFieldLabel("es.name")).toBe("Nombre en castellano");
    expect(errorFieldLabel("fr.description")).toBe("Descripción en francés");
    expect(errorFieldLabel("price")).toBe("Precio");
    expect(errorFieldLabel("otro")).toBe("otro");
    expect(orderedErrorKeys({ price: "x", "en.name": "y", "es.name": "z" })).toEqual(["es.name", "price", "en.name"]);
  });

  it("cuenta los campos y datos que faltan", () => {
    expect(errorSummaryTitle(1)).toBe("Revisa 1 campo para guardar el plato");
    expect(errorSummaryTitle(2)).toBe("Revisa 2 campos para guardar el plato");
    expect(missingDataLabel(1)).toBe("Falta 1 dato para poder guardar");
    expect(missingDataLabel(2)).toBe("Faltan 2 datos para poder guardar");
  });
});
