import { describe, expect, it } from "vitest";

import { issuesToApiError } from "../errors";
import { IMPORT_MAX_CATEGORIES, IMPORT_MAX_DISHES } from "../menu-import";
import { importRequestSchema } from "./menu-import";

const dish = { name: "Croquetas", description: null, price_cents: 950, allergens: ["milk", "gluten"] };

function codeOf(input: unknown) {
  const result = importRequestSchema.safeParse(input);
  if (result.success) return null;
  return issuesToApiError(result.error.issues).code;
}

describe("importRequestSchema", () => {
  it("acepta una importación válida y normaliza alérgenos", () => {
    const parsed = importRequestSchema.parse({
      language: "es",
      confirm_replace: true,
      categories: [{ name: " Raciones ", dishes: [dish] }],
    });
    expect(parsed.categories[0]!.name).toBe("Raciones");
    expect(parsed.categories[0]!.dishes[0]!.allergens).toEqual(["gluten", "milk"]);
  });

  it("exige confirm_replace: true", () => {
    expect(codeOf({ language: "es", categories: [] })).toBe("validation_failed");
    expect(codeOf({ language: "es", confirm_replace: false, categories: [] })).toBe("validation_failed");
  });

  it("alérgeno fuera del catálogo → invalid_allergen", () => {
    expect(
      codeOf({
        language: "es",
        confirm_replace: true,
        categories: [{ name: "A", dishes: [{ ...dish, allergens: ["kryptonita"] }] }],
      }),
    ).toBe("invalid_allergen");
  });

  it("más de 40 categorías o 400 platos → import_too_large", () => {
    const categories = Array.from({ length: IMPORT_MAX_CATEGORIES + 1 }, (_, i) => ({ name: `C${i}`, dishes: [] }));
    expect(codeOf({ language: "es", confirm_replace: true, categories })).toBe("import_too_large");
    const dishes = Array.from({ length: IMPORT_MAX_DISHES + 1 }, () => dish);
    expect(codeOf({ language: "es", confirm_replace: true, categories: [{ name: "A", dishes }] })).toBe(
      "import_too_large",
    );
  });

  it("nombre vacío o precio negativo → validation_failed", () => {
    expect(codeOf({ language: "es", confirm_replace: true, categories: [{ name: " ", dishes: [] }] })).toBe(
      "validation_failed",
    );
    expect(
      codeOf({
        language: "es",
        confirm_replace: true,
        categories: [{ name: "A", dishes: [{ ...dish, price_cents: -1 }] }],
      }),
    ).toBe("validation_failed");
  });
});
