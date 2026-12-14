import { describe, expect, it } from "vitest";

import {
  enabledLanguages,
  initialPendingLanguage,
  languageStatusText,
  pendingCountText,
  progressText,
  toggleLanguage,
  untranslatedDishesText,
} from "./languages";

describe("toggleLanguage", () => {
  it("activa en orden canónico y con el castellano", () => {
    expect(toggleLanguage({ enabled: ["es", "en"], defaultLanguage: "en" }, "eu", true)).toEqual({
      enabled: ["es", "eu", "en"],
      defaultLanguage: "en",
    });
  });

  it("al desactivar el idioma por defecto, la carta pasa a castellano", () => {
    expect(toggleLanguage({ enabled: ["es", "en", "fr"], defaultLanguage: "en" }, "en", false)).toEqual({
      enabled: ["es", "fr"],
      defaultLanguage: "es",
    });
  });

  it("no desactiva el castellano", () => {
    const settings = { enabled: ["es", "en"] as const, defaultLanguage: "es" as const };
    expect(toggleLanguage({ ...settings, enabled: [...settings.enabled] }, "es", false).enabled).toEqual(["es", "en"]);
  });
});

describe("textos de idiomas", () => {
  it("ordena los activos", () => {
    expect(enabledLanguages(["fr", "en"])).toEqual(["es", "en", "fr"]);
  });

  it("describe el progreso", () => {
    expect(progressText({ translated: 32, total: 32 })).toBe("32 de 32 platos · completo");
    expect(progressText({ translated: 26, total: 32 })).toBe("26 de 32 platos traducidos");
    expect(progressText({ translated: 0, total: 0 })).toBe("0 de 0 platos traducidos");
    expect(languageStatusText(0, true)).toBe("Completo");
    expect(languageStatusText(6, true)).toBe("Faltan 6");
    expect(languageStatusText(1, true)).toBe("Falta 1");
    expect(languageStatusText(6, false)).toBe("Desactivado");
    expect(pendingCountText(1)).toBe("1 pendiente");
    expect(pendingCountText(6)).toBe("6 pendientes");
    expect(untranslatedDishesText(6)).toBe("6 platos sin traducir");
  });
});

describe("initialPendingLanguage", () => {
  const progress = [
    { lang: "es" as const, pending: [] },
    { lang: "en" as const, pending: [] },
    { lang: "fr" as const, pending: [1, 2] },
    { lang: "de" as const, pending: [1] },
    { lang: "it" as const, pending: [1] },
  ];

  it("usa el pedido si está activo y le falta algo; si no, el primero con pendientes", () => {
    expect(initialPendingLanguage(progress, ["es", "en", "fr", "de"], "de")).toBe("de");
    expect(initialPendingLanguage(progress, ["es", "en", "fr", "de"], "it")).toBe("fr");
    expect(initialPendingLanguage(progress, ["es", "en", "fr", "de"])).toBe("fr");
    expect(initialPendingLanguage(progress, ["es", "en"])).toBeNull();
  });
});
