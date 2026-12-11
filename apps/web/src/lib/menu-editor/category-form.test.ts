import { describe, expect, it } from "vitest";

import { categoryToFormValues, normalizeCategoryFormValues, validateCategoryForm } from "./category-form";
import { toFormTranslations } from "./translations";

describe("validateCategoryForm", () => {
  it("guarda solo el nombre por idioma", () => {
    const translations = toFormTranslations({ es: { name: " Raciones " }, en: { name: "Sharing plates" } });
    translations.es.description = "no se guarda";
    expect(validateCategoryForm({ translations, isVisible: false })).toEqual({
      ok: true,
      data: { translations: { es: { name: "Raciones" }, en: { name: "Sharing plates" } }, isVisible: false },
    });
  });

  it("exige el castellano", () => {
    const result = validateCategoryForm({ translations: toFormTranslations({ en: { name: "Drinks" } }), isVisible: true });
    expect(result.ok).toBe(false);
    expect(!result.ok && result.fieldErrors["es.name"]).toBeTruthy();
  });
});

describe("categoryToFormValues / normalizeCategoryFormValues", () => {
  it("valores por defecto de una categoría nueva", () => {
    const v = categoryToFormValues(null);
    expect(v.isVisible).toBe(true);
    expect(v.translations.es.name).toBe("");
  });

  it("coerciona entradas no confiables", () => {
    expect(normalizeCategoryFormValues({ isVisible: false, translations: { es: { name: "Postres" } } })).toMatchObject({
      isVisible: false,
      translations: { es: { name: "Postres", description: "" } },
    });
    expect(normalizeCategoryFormValues(undefined).isVisible).toBe(true);
  });
});

describe("idiomas inactivos", () => {
  it("editar el castellano conserva las traducciones guardadas de idiomas que ya no están activos", () => {
    const form = categoryToFormValues({
      isVisible: true,
      translations: { es: { name: "Postres" }, eu: { name: "Postreak" }, it: { name: "Dolci" } },
    });
    form.translations.es.name = "Postres caseros";
    const result = validateCategoryForm(normalizeCategoryFormValues(JSON.parse(JSON.stringify(form))));
    expect(result.ok && result.data.translations).toEqual({
      es: { name: "Postres caseros" },
      eu: { name: "Postreak" },
      it: { name: "Dolci" },
    });
  });
});
