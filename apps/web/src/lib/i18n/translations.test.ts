import { describe, expect, it } from "vitest";

import {
  getIncompleteLanguages,
  getTranslation,
  getTranslationStatus,
  getTranslationWithSource,
  toTranslations,
} from "./translations";

const croquetas = {
  es: { name: "Croquetas de jamón", description: "Caseras, 6 unidades" },
  en: { name: "Ham croquettes", description: "" },
  fr: { name: "  ", description: "Maison" },
};

describe("getTranslation", () => {
  it("devuelve el texto del idioma pedido", () => {
    expect(getTranslation(croquetas, "en", "name")).toBe("Ham croquettes");
  });

  it("cae a castellano si falta o está vacío", () => {
    expect(getTranslation(croquetas, "en", "description")).toBe("Caseras, 6 unidades");
    expect(getTranslation(croquetas, "fr", "name")).toBe("Croquetas de jamón");
    expect(getTranslation(croquetas, "de", "name")).toBe("Croquetas de jamón");
  });

  it("devuelve cadena vacía si tampoco hay castellano", () => {
    expect(getTranslation({ es: { name: "Pan" } }, "en", "description")).toBe("");
    expect(getTranslation(null, "en", "name")).toBe("");
  });

  it("informa de cuándo se usa el fallback", () => {
    expect(getTranslationWithSource(croquetas, "de", "name")).toEqual({
      text: "Croquetas de jamón",
      lang: "es",
      isFallback: true,
    });
    expect(getTranslationWithSource(croquetas, "en", "name").isFallback).toBe(false);
  });
});

describe("estado de traducción", () => {
  it("complete / partial / missing respecto a los campos con texto en castellano", () => {
    expect(getTranslationStatus(croquetas, "es")).toBe("complete");
    expect(getTranslationStatus(croquetas, "en")).toBe("partial");
    expect(getTranslationStatus(croquetas, "fr")).toBe("partial");
    expect(getTranslationStatus(croquetas, "de")).toBe("missing");
    expect(getTranslationStatus({ es: { name: "Pan" } }, "en", ["name", "description"])).toBe("missing");
  });

  it("lista los idiomas incompletos (nunca el castellano)", () => {
    expect(getIncompleteLanguages(croquetas, ["es", "en", "fr", "de"])).toEqual(["en", "fr", "de"]);
  });
});

describe("toTranslations", () => {
  it("descarta idiomas y campos desconocidos", () => {
    expect(toTranslations({ es: { name: "Pan", foo: 1 }, xx: { name: "?" } })).toEqual({ es: { name: "Pan" } });
    expect(toTranslations("nope")).toEqual({});
  });
});

describe("fallback a castellano: casos adicionales", () => {
  it("un texto solo con espacios cuenta como vacío y cae a castellano", () => {
    expect(getTranslation({ es: { name: "Pan" }, en: { name: "   " } }, "en", "name")).toBe("Pan");
  });

  it("el castellano no usa fallback (isFallback false aunque falte)", () => {
    expect(getTranslationWithSource({ es: { name: "Pan" } }, "es", "name")).toEqual({
      text: "Pan",
      lang: "es",
      isFallback: false,
    });
  });

  it("sin texto en ningún idioma devuelve cadena vacía con isFallback true", () => {
    expect(getTranslationWithSource({}, "fr", "description")).toEqual({
      text: "",
      lang: "es",
      isFallback: true,
    });
  });
});

describe("toTranslations con entradas basura", () => {
  it.each([null, undefined, "texto", 42, true, ["es", "en"]])("%j → {}", (value) => {
    expect(toTranslations(value)).toEqual({});
  });

  it("claves de idioma no válidas se descartan", () => {
    expect(toTranslations({ xx: { name: "x" }, "es-ES": { name: "y" }, __proto__: { name: "z" } })).toEqual({});
  });

  it("entradas de idioma que no son objetos se descartan", () => {
    expect(toTranslations({ es: "Pan", en: ["Bread"], fr: null, de: 3 })).toEqual({});
  });

  it("campos con tipo incorrecto se omiten sin romper el idioma", () => {
    expect(toTranslations({ es: { name: 5, description: null } })).toEqual({ es: {} });
  });

  it("conserva solo name y description", () => {
    expect(toTranslations({ it: { name: "Zuppa", extra: "x" } })).toEqual({ it: { name: "Zuppa" } });
  });
});

describe("estado de traducción: casos adicionales", () => {
  it("sin castellano no hay nada que traducir → complete", () => {
    expect(getTranslationStatus({}, "en")).toBe("complete");
    expect(getTranslationStatus(null, "en")).toBe("complete");
  });

  it("solo se evalúan los campos pedidos", () => {
    const t = { es: { name: "Pan", description: "Casero" }, en: { name: "Bread" } };
    expect(getTranslationStatus(t, "en", ["name"])).toBe("complete");
    expect(getTranslationStatus(t, "en", ["name", "description"])).toBe("partial");
  });

  it("getIncompleteLanguages devuelve [] si todo está completo", () => {
    const t = { es: { name: "Pan" }, en: { name: "Bread" } };
    expect(getIncompleteLanguages(t, ["es", "en"])).toEqual([]);
  });
});
