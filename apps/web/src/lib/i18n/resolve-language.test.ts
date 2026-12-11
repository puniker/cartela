import { describe, expect, it } from "vitest";

import {
  parseAcceptLanguage,
  resolveMenuLanguage,
  resolveRequestLanguage,
  sortLanguages,
} from "./resolve-language";

describe("parseAcceptLanguage", () => {
  it("ordena por q y respeta el orden original en empates", () => {
    expect(parseAcceptLanguage("fr-FR,fr;q=0.9,en;q=0.8,de;q=0.7")).toEqual(["fr", "fr", "en", "de"]);
    expect(parseAcceptLanguage("en;q=0.5, eu")).toEqual(["eu", "en"]);
  });

  it("ignora comodines, q=0 y valores vacíos", () => {
    expect(parseAcceptLanguage("*, ja;q=0, it;q=0.3")).toEqual(["it"]);
    expect(parseAcceptLanguage("")).toEqual([]);
    expect(parseAcceptLanguage(null)).toEqual([]);
  });
});

describe("resolveRequestLanguage", () => {
  it("la cookie válida manda sobre Accept-Language", () => {
    expect(resolveRequestLanguage("de", "en-GB,en;q=0.9")).toBe("de");
  });

  it("ignora cookies con valores no soportados", () => {
    expect(resolveRequestLanguage("ja", "ca-ES,ca;q=0.9")).toBe("ca");
  });

  it("toma el primer idioma soportado de Accept-Language", () => {
    expect(resolveRequestLanguage(undefined, "ja-JP,ja;q=0.9,gl;q=0.8,en;q=0.7")).toBe("gl");
    expect(resolveRequestLanguage(undefined, "EN-us")).toBe("en");
  });

  it("devuelve null si nada coincide (el proxy reescribe a 'auto')", () => {
    expect(resolveRequestLanguage(undefined, "ja,zh;q=0.8")).toBeNull();
    expect(resolveRequestLanguage(undefined, undefined)).toBeNull();
  });
});

describe("resolveMenuLanguage", () => {
  const business = { default_language: "en" as const, enabled_languages: ["es", "en", "fr"] as ("es" | "en" | "fr")[] };

  it("usa el idioma pedido si está activo", () => {
    expect(resolveMenuLanguage("fr", business)).toBe("fr");
  });

  it("auto, desactivado o inválido → default_language", () => {
    expect(resolveMenuLanguage("auto", business)).toBe("en");
    expect(resolveMenuLanguage("de", business)).toBe("en");
    expect(resolveMenuLanguage("xx", business)).toBe("en");
  });

  it("si default_language no está activo, castellano", () => {
    expect(resolveMenuLanguage("auto", { default_language: "de", enabled_languages: ["es"] })).toBe("es");
  });
});

describe("parseAcceptLanguage: casos adicionales", () => {
  it("ordena por q descendente (orden de q, no de aparición)", () => {
    expect(parseAcceptLanguage("en;q=0.2,fr;q=0.9,de;q=0.5")).toEqual(["fr", "de", "en"]);
  });

  it("q mal formado se trata como 0 (excluido)", () => {
    expect(parseAcceptLanguage("fr;q=abc, de")).toEqual(["de"]);
    expect(parseAcceptLanguage("fr;q=, de")).toEqual(["de"]);
  });

  it("q=0 explícito se excluye aunque sea el único", () => {
    expect(parseAcceptLanguage("fr;q=0")).toEqual([]);
  });

  it("un código con región se reduce a su primario", () => {
    expect(parseAcceptLanguage("pt-BR;q=0.5, ca-ES")).toEqual(["ca", "pt"]);
  });

  it("cabecera solo con comodín o basura → []", () => {
    expect(parseAcceptLanguage("*")).toEqual([]);
    expect(parseAcceptLanguage(" , ,")).toEqual([]);
  });
});

describe("resolveRequestLanguage: casos adicionales", () => {
  it("cookie vacía o null cae a Accept-Language", () => {
    expect(resolveRequestLanguage("", "it;q=0.8")).toBe("it");
    expect(resolveRequestLanguage(null, "it;q=0.8")).toBe("it");
  });

  it("cookie válida sin Accept-Language", () => {
    expect(resolveRequestLanguage("eu", null)).toBe("eu");
  });

  it("cookie en mayúsculas no es válida (los códigos son minúsculas)", () => {
    expect(resolveRequestLanguage("DE", "fr")).toBe("fr");
  });
});

describe("resolveMenuLanguage: casos adicionales", () => {
  it("idioma pedido válido pero desactivado en el negocio → default_language", () => {
    expect(
      resolveMenuLanguage("gl", { default_language: "es", enabled_languages: ["es", "en"] }),
    ).toBe("es");
  });

  it("default_language activo se usa cuando el pedido es 'auto'", () => {
    expect(
      resolveMenuLanguage("auto", { default_language: "it", enabled_languages: ["es", "it"] }),
    ).toBe("it");
  });
});

describe("sortLanguages", () => {
  it("ordena según el enum canónico (es primero, it último)", () => {
    expect(sortLanguages(["it", "es", "de"])).toEqual(["es", "de", "it"]);
  });

  it("lista vacía → []", () => {
    expect(sortLanguages([])).toEqual([]);
  });

  it("no duplica idiomas repetidos en la entrada", () => {
    expect(sortLanguages(["en", "en", "fr"])).toEqual(["en", "fr"]);
  });
});

describe("fallback con idiomas activos (spec: idiomas activos de la carta)", () => {
  const business = { default_language: "es" as const, enabled_languages: ["es", "en"] as ("es" | "en")[] };

  it("negocio {es,en} y navegador en fr → es", () => {
    // El proxy no conoce los idiomas activos: elige fr por el navegador…
    const requested = resolveRequestLanguage(undefined, "fr-FR,fr;q=0.9");
    expect(requested).toBe("fr");
    // …y la página, al ver que fr no está activo, usa default_language.
    expect(resolveMenuLanguage(requested ?? "auto", business)).toBe("es");
  });

  it("cookie con un idioma inactivo → default_language", () => {
    const requested = resolveRequestLanguage("de", "en");
    expect(requested).toBe("de");
    expect(resolveMenuLanguage(requested ?? "auto", { ...business, default_language: "en" })).toBe("en");
  });

  it("navegador en un idioma activo → ese idioma", () => {
    expect(resolveMenuLanguage(resolveRequestLanguage(undefined, "en-GB") ?? "auto", business)).toBe("en");
  });

  it("idioma inactivo y default_language inactivo → es", () => {
    expect(resolveMenuLanguage("fr", { default_language: "de", enabled_languages: ["es", "en"] })).toBe("es");
  });

  it("solo castellano activo: cualquier idioma pedido → es", () => {
    for (const lang of ["eu", "ca", "gl", "en", "fr", "de", "it", "auto"]) {
      expect(resolveMenuLanguage(lang, { default_language: "es", enabled_languages: ["es"] })).toBe("es");
    }
  });
});
