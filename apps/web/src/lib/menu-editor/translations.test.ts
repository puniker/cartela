import { APP_LANGUAGES } from "@cartela/shared/languages";
import { describe, expect, it } from "vitest";

import {
  CATEGORY_FIELDS,
  DISH_FIELDS,
  fromFormTranslations,
  languagesWithErrors,
  missingLanguagesLabel,
  normalizeFormTranslations,
  summarizeTranslations,
  textTabStatus,
  toFormTranslations,
  validateTranslations,
} from "./translations";

describe("toFormTranslations", () => {
  it("rellena los 8 idiomas con cadenas vacías", () => {
    const form = toFormTranslations({ es: { name: "Croquetas" }, en: { name: "Croquettes", description: "Ham" } });
    expect(Object.keys(form)).toEqual([...APP_LANGUAGES]);
    expect(form.es).toEqual({ name: "Croquetas", description: "" });
    expect(form.en).toEqual({ name: "Croquettes", description: "Ham" });
    expect(form.fr).toEqual({ name: "", description: "" });
  });

  it("acepta null", () => {
    expect(toFormTranslations(null).es).toEqual({ name: "", description: "" });
  });
});

describe("fromFormTranslations", () => {
  it("recorta, descarta vacíos y omite idiomas sin texto", () => {
    const form = toFormTranslations({});
    form.es = { name: "  Croquetas  ", description: " " };
    form.en = { name: "Croquettes", description: "Homemade" };
    expect(fromFormTranslations(form, DISH_FIELDS)).toEqual({
      es: { name: "Croquetas" },
      en: { name: "Croquettes", description: "Homemade" },
    });
  });

  it("descarta campos no admitidos por la entidad (categorías solo name)", () => {
    const form = toFormTranslations({ es: { name: "Raciones", description: "x" } });
    expect(fromFormTranslations(form, CATEGORY_FIELDS)).toEqual({ es: { name: "Raciones" } });
  });

  it("ignora tipos raros", () => {
    expect(fromFormTranslations({ es: { name: 3 as unknown as string } }, DISH_FIELDS)).toEqual({});
  });
});

describe("normalizeFormTranslations", () => {
  it("descarta idiomas desconocidos y valores no string", () => {
    const form = normalizeFormTranslations({ es: { name: "Hola", description: 5 }, xx: { name: "No" } });
    expect(form.es).toEqual({ name: "Hola", description: "" });
    expect("xx" in form).toBe(false);
    expect(normalizeFormTranslations("basura").it).toEqual({ name: "", description: "" });
  });
});

describe("validateTranslations", () => {
  it("exige el nombre en castellano", () => {
    const errors = validateTranslations(toFormTranslations({ en: { name: "Only English" } }), DISH_FIELDS);
    expect(errors["es.name"]).toMatch(/castellano/);
  });

  it("aplica los límites de 150 y 1000 caracteres en cualquier idioma", () => {
    const form = toFormTranslations({ es: { name: "Ok" } });
    form.de.name = "a".repeat(151);
    form.fr.description = "b".repeat(1001);
    const errors = validateTranslations(form, DISH_FIELDS);
    expect(Object.keys(errors).sort()).toEqual(["de.name", "fr.description"]);
    expect(languagesWithErrors(errors)).toEqual(["fr", "de"]);
  });

  it("no valida campos que la entidad no usa", () => {
    const form = toFormTranslations({ es: { name: "Ok", description: "c".repeat(2000) } });
    expect(validateTranslations(form, CATEGORY_FIELDS)).toEqual({});
  });

  it("el límite es inclusivo", () => {
    const form = toFormTranslations({ es: { name: "a".repeat(150), description: "b".repeat(1000) } });
    expect(validateTranslations(form, DISH_FIELDS)).toEqual({});
  });
});

describe("summarizeTranslations", () => {
  const langs = [...APP_LANGUAGES];

  it("cuenta idiomas completos e incompletos", () => {
    const summary = summarizeTranslations(
      {
        es: { name: "Croquetas", description: "Caseras" },
        en: { name: "Croquettes", description: "Homemade" },
        fr: { name: "Croquettes" }, // falta descripción → incompleta
      },
      langs,
      DISH_FIELDS,
    );
    expect(summary.total).toBe(8);
    expect(summary.complete).toBe(2);
    expect(summary.incomplete).toEqual(["eu", "ca", "gl", "fr", "de", "it"]);
    expect(summary.missingBase).toBe(false);
  });

  it("sin descripción en castellano solo cuenta el nombre", () => {
    const summary = summarizeTranslations({ es: { name: "Gilda" }, eu: { name: "Gilda" } }, ["es", "eu", "en"], DISH_FIELDS);
    expect(summary.complete).toBe(2);
    expect(summary.incomplete).toEqual(["en"]);
  });

  it("marca la falta del castellano", () => {
    const summary = summarizeTranslations({}, ["es", "en"], CATEGORY_FIELDS);
    expect(summary.missingBase).toBe(true);
    expect(summary.complete).toBe(1);
  });
});

describe("missingLanguagesLabel", () => {
  it("singular y plural", () => {
    expect(missingLanguagesLabel(1)).toBe("Falta 1 idioma");
    expect(missingLanguagesLabel(3)).toBe("Faltan 3 idiomas");
  });
});

describe("textTabStatus", () => {
  const fields = ["name", "description"] as const;

  it("gris mientras no hay nombre en castellano", () => {
    const form = toFormTranslations({});
    expect(textTabStatus(form, "es", fields, {})).toBe("empty");
    expect(textTabStatus(form, "fr", fields, {})).toBe("empty");
  });

  it("verde completo, ámbar incompleto y rojo con error", () => {
    const form = toFormTranslations({
      es: { name: "Bacalao", description: "Al pil-pil" },
      en: { name: "Cod", description: "Pil-pil" },
      fr: { name: "Morue" },
    });
    expect(textTabStatus(form, "es", fields, {})).toBe("complete");
    expect(textTabStatus(form, "en", fields, {})).toBe("complete");
    expect(textTabStatus(form, "fr", fields, {})).toBe("incomplete");
    expect(textTabStatus(form, "de", fields, {})).toBe("incomplete");
    expect(textTabStatus(form, "en", fields, { "en.name": "Demasiado largo" })).toBe("error");
  });
});
