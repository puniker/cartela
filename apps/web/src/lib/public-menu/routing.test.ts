import { describe, expect, it } from "vitest";

import {
  PLACEHOLDER_SLUG,
  decideMenuLanguage,
  menuPath,
  normalizeRouteSlug,
  unpublishedMenuLanguage,
} from "./routing";

describe("normalizeRouteSlug", () => {
  it("pasa a minúsculas los slugs válidos", () => {
    expect(normalizeRouteSlug("bar-txoko")).toBe("bar-txoko");
    expect(normalizeRouteSlug("Bar-Txoko")).toBe("bar-txoko");
  });

  it.each([PLACEHOLDER_SLUG, "ab", "a".repeat(61), "bar_txoko", "-bar", "bar--txoko", "bär", ""])(
    "%j no es un slug → null",
    (raw) => {
      expect(normalizeRouteSlug(raw)).toBeNull();
    },
  );
});

describe("menuPath", () => {
  it("con idioma, sin idioma y con auto", () => {
    expect(menuPath("bar", "en")).toBe("/c/bar/en");
    expect(menuPath("bar")).toBe("/c/bar");
    expect(menuPath("bar", "auto")).toBe("/c/bar");
  });
});

describe("decideMenuLanguage", () => {
  const business = { defaultLanguage: "en" as const, enabledLanguages: ["es", "en", "fr"] as const };

  it("idioma activo → se pinta", () => {
    expect(decideMenuLanguage("fr", business)).toEqual({ action: "render", lang: "fr" });
  });

  it("auto → se pinta en el idioma por defecto sin redirigir", () => {
    expect(decideMenuLanguage("auto", business)).toEqual({ action: "render", lang: "en" });
  });

  it("idioma desactivado o desconocido → redirección al por defecto", () => {
    expect(decideMenuLanguage("de", business)).toEqual({ action: "redirect", lang: "en" });
    expect(decideMenuLanguage("xx", business)).toEqual({ action: "redirect", lang: "en" });
  });
});

describe("decideMenuLanguage con idiomas activos", () => {
  const business = { defaultLanguage: "es" as const, enabledLanguages: ["es", "en"] as const };

  it("/c/x/fr con fr inactivo → redirección a es", () => {
    const decision = decideMenuLanguage("fr", business);
    expect(decision).toEqual({ action: "redirect", lang: "es" });
    expect(menuPath("x", decision.lang)).toBe("/c/x/es");
  });

  it("/c/x/en con en activo → se pinta en en", () => {
    expect(decideMenuLanguage("en", business)).toEqual({ action: "render", lang: "en" });
  });

  it("/c/x/es siempre se pinta (es siempre activo)", () => {
    expect(decideMenuLanguage("es", business)).toEqual({ action: "render", lang: "es" });
  });

  it("navegador en fr (el proxy reescribe a /c/x/fr) → redirección a es", () => {
    expect(decideMenuLanguage("fr", business).lang).toBe("es");
  });

  it("default_language inactivo → redirección a es", () => {
    expect(decideMenuLanguage("fr", { defaultLanguage: "de", enabledLanguages: ["es", "en"] })).toEqual({
      action: "redirect",
      lang: "es",
    });
    expect(decideMenuLanguage("auto", { defaultLanguage: "de", enabledLanguages: ["es", "en"] })).toEqual({
      action: "render",
      lang: "es",
    });
  });
});

describe("unpublishedMenuLanguage (carta oculta)", () => {
  it("usa el idioma de la URL si es uno de los 8, aunque el negocio no lo tenga activo", () => {
    expect(unpublishedMenuLanguage("fr", "es")).toBe("fr");
    expect(unpublishedMenuLanguage("eu", "en")).toBe("eu");
  });

  it("auto o desconocido → el idioma por defecto del negocio", () => {
    expect(unpublishedMenuLanguage("auto", "ca")).toBe("ca");
    expect(unpublishedMenuLanguage("xx", "en")).toBe("en");
    expect(unpublishedMenuLanguage("", "es")).toBe("es");
  });
});
