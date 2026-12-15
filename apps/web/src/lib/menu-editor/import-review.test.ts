import type { ImportProposal } from "@cartela/shared/schemas";
import { describe, expect, it } from "vitest";

import {
  addCategory,
  addDish,
  buildImportInput,
  countReview,
  createKeyGenerator,
  importInputError,
  isEdited,
  languageNotice,
  pressImport,
  removeCategory,
  removeDish,
  restoreCategory,
  restoreDish,
  reviewFromProposal,
  setLanguage,
  updateCategory,
  updateDish,
  validateReview,
} from "./import-review";

const PROPOSAL: ImportProposal = {
  language: "en",
  truncated: false,
  categories: [
    {
      name: "Starters",
      dishes: [
        { name: "Croquettes", description: "Ham", price_cents: 950, allergens: ["gluten", "milk"] },
        { name: "Water", description: null, price_cents: null, allergens: [] },
      ],
    },
    { name: "Desserts", dishes: [{ name: "Flan", description: null, price_cents: 450, allergens: ["eggs"] }] },
  ],
};

function review() {
  return reviewFromProposal(PROPOSAL, createKeyGenerator());
}

describe("reviewFromProposal", () => {
  it("idioma detectado, precio en euros con coma y alérgenos sugeridos marcados", () => {
    const state = review();
    expect(state.language).toBe("en");
    const [croquettes, water] = state.categories[0]!.dishes;
    expect(croquettes).toMatchObject({ price: "9,50", description: "Ham", allergens: ["gluten", "milk"], suggested: ["gluten", "milk"] });
    expect(water).toMatchObject({ price: "", description: "", allergens: [] });
  });

  it("descarta códigos fuera de los 14 y un idioma desconocido pasa a es", () => {
    const state = reviewFromProposal(
      {
        language: "xx" as never,
        truncated: true,
        categories: [{ name: "A", dishes: [{ name: "X", description: null, price_cents: 100, allergens: ["gluten", "kryptonita" as never] }] }],
      },
      createKeyGenerator(),
    );
    expect(state.language).toBe("es");
    expect(state.truncated).toBe(true);
    expect(state.categories[0]!.dishes[0]!.allergens).toEqual(["gluten"]);
  });
});

describe("edición", () => {
  it("el admin puede cambiar el idioma detectado y es el que se envía", () => {
    const state = setLanguage(review(), "fr");
    expect(state.language).toBe("fr");
    expect(buildImportInput(state)?.language).toBe("fr");
  });

  it("los alérgenos sugeridos se pueden desmarcar y marcar otros; el distintivo (suggested) se conserva", () => {
    let state = review();
    const dishKey = state.categories[0]!.dishes[0]!.key;
    state = updateDish(state, dishKey, { allergens: ["milk", "eggs"] });
    const dish = state.categories[0]!.dishes[0]!;
    expect(dish.allergens).toEqual(["milk", "eggs"]);
    expect(dish.suggested).toEqual(["gluten", "milk"]);
    expect(buildImportInput(state)!.categories[0]!.dishes[0]!.allergens).toEqual(["milk", "eggs"]);
  });

  it("añadir categorías y platos (sin sugeridos) y quitar con deshacer", () => {
    const nextKey = createKeyGenerator("n");
    let state = addCategory(review(), nextKey());
    const newCategory = state.categories.at(-1)!;
    state = addDish(state, newCategory.key, nextKey());
    expect(state.categories.at(-1)!.dishes[0]).toMatchObject({ name: "", price: "", allergens: [], suggested: [] });

    const first = state.categories[0]!;
    const removedCategory = removeCategory(state, first.key);
    expect(removedCategory.state.categories.map((c) => c.name)).not.toContain("Starters");
    expect(restoreCategory(removedCategory.state, removedCategory.removed!).categories[0]!.name).toBe("Starters");

    const dishKey = first.dishes[1]!.key;
    const removedDish = removeDish(state, dishKey);
    expect(removedDish.state.categories[0]!.dishes).toHaveLength(1);
    expect(restoreDish(removedDish.state, removedDish.removed!).categories[0]!.dishes[1]!.key).toBe(dishKey);
  });

  it("isEdited detecta cambios para pedir confirmación al descartar", () => {
    const initial = review();
    expect(isEdited(initial, review())).toBe(false);
    expect(isEdited(initial, updateCategory(initial, initial.categories[0]!.key, { name: "Otra" }))).toBe(true);
  });
});

describe("recuentos y validación", () => {
  it("cuenta solo categorías con platos", () => {
    const state = addCategory(review(), "vacia");
    expect(countReview(state)).toEqual({ categories: 2, dishes: 3 });
  });

  it("nombre vacío bloquea; precio vacío no; precio inválido bloquea", () => {
    let state = review();
    const [a, b] = state.categories[0]!.dishes;
    state = updateDish(state, a!.key, { name: "  " });
    state = updateDish(state, b!.key, { price: "abc" });
    const errors = validateReview(state);
    expect(errors.dishes[a!.key]).toEqual({ name: "Escribe el nombre." });
    expect(errors.dishes[b!.key]).toEqual({ price: "Escribe un precio válido, por ejemplo 9,50." });
    expect(errors.count).toBe(2);
    expect(buildImportInput(state)).toBeNull();

    // Sin precio sí se puede guardar.
    const ok = updateDish(review(), b!.key, { price: "" });
    expect(validateReview(ok).count).toBe(0);
    expect(buildImportInput(ok)!.categories[0]!.dishes[1]!.price_cents).toBeNull();
  });

  it("la categoría sin nombre con platos bloquea; la categoría vacía se descarta sola", () => {
    let state = review();
    state = updateCategory(state, state.categories[1]!.key, { name: "" });
    expect(validateReview(state).categories[state.categories[1]!.key]).toBe("Escribe el nombre.");
    state = addCategory(review(), "vacia");
    expect(validateReview(state).count).toBe(0);
    expect(buildImportInput(state)!.categories).toHaveLength(2);
  });

  it("buildImportInput: céntimos, descripción vacía → null y textos recortados", () => {
    let state = review();
    state = updateDish(state, state.categories[0]!.dishes[0]!.key, { price: "12.5 €", description: "  " });
    const input = buildImportInput(state)!;
    expect(input.categories[0]!.dishes[0]).toMatchObject({ price_cents: 1250, description: null });
    expect(input.categories[1]!.dishes[0]).toMatchObject({ name: "Flan", price_cents: 450 });
  });
});

describe("pulsar «Importar»", () => {
  it("nunca escribe: con datos válidos pide la confirmación destructiva (también con la carta vacía de origen)", () => {
    const pressed = pressImport(review());
    expect(pressed.kind).toBe("confirm");
    if (pressed.kind === "confirm") expect(pressed.input.categories).toHaveLength(2);
  });

  it("con errores devuelve los errores y sin platos queda vacío", () => {
    const state = updateDish(review(), review().categories[0]!.dishes[0]!.key, { name: "" });
    expect(pressImport(state).kind).toBe("invalid");
    const empty = { ...review(), categories: [] };
    expect(pressImport(empty).kind).toBe("empty");
  });
});

describe("importInputError (comprobación de la server action)", () => {
  const dish = { name: "X", description: null, price_cents: 100, allergens: [] as string[] };
  const valid = { language: "es", categories: [{ name: "A", dishes: [dish] }] };

  it("acepta lo que genera buildImportInput", () => {
    expect(importInputError(buildImportInput(review()))).toBeNull();
    expect(importInputError(valid)).toBeNull();
  });

  it("rechaza estructura inválida, alérgenos desconocidos y exceso de tamaño", () => {
    expect(importInputError(null)).toBe("validation_failed");
    expect(importInputError({ ...valid, language: "xx" })).toBe("validation_failed");
    expect(importInputError({ ...valid, categories: [{ name: " ", dishes: [dish] }] })).toBe("validation_failed");
    expect(importInputError({ ...valid, categories: [{ name: "A", dishes: [{ ...dish, price_cents: -1 }] }] })).toBe("validation_failed");
    expect(importInputError({ ...valid, categories: [{ name: "A", dishes: [{ ...dish, allergens: ["kryptonita"] }] }] })).toBe("invalid_allergen");
    expect(importInputError({ ...valid, categories: Array.from({ length: 41 }, () => ({ name: "A", dishes: [dish] })) })).toBe("import_too_large");
    expect(importInputError({ ...valid, categories: [{ name: "A", dishes: Array.from({ length: 401 }, () => dish) }] })).toBe("import_too_large");
  });
});

describe("languageNotice", () => {
  it("es no copia ni activa; otro idioma copia a es y activa solo si no estaba", () => {
    expect(languageNotice("es", ["es", "en"])).toEqual({ copyToSpanish: false, willEnable: false });
    expect(languageNotice("en", ["es", "en"])).toEqual({ copyToSpanish: true, willEnable: false });
    expect(languageNotice("fr", ["es", "en"])).toEqual({ copyToSpanish: true, willEnable: true });
  });
});
