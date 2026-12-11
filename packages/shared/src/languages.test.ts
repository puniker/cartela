import { describe, expect, it } from "vitest";

import {
  APP_LANGUAGES,
  BASE_LANGUAGE,
  DEFAULT_ENABLED_LANGUAGES,
  getLanguageSettingsProblem,
  isAppLanguage,
  normalizeEnabledLanguages,
} from "./languages";
import { enabledLanguagesSchema } from "./schemas";

describe("idiomas", () => {
  it("orden canónico, base y activos por defecto", () => {
    expect(APP_LANGUAGES).toEqual(["es", "eu", "ca", "gl", "en", "fr", "de", "it"]);
    expect(BASE_LANGUAGE).toBe("es");
    expect(DEFAULT_ENABLED_LANGUAGES).toEqual(["es", "en"]);
  });

  it("isAppLanguage", () => {
    expect(isAppLanguage("gl")).toBe(true);
    expect(isAppLanguage("pt")).toBe(false);
    expect(isAppLanguage("ES")).toBe(false);
    expect(isAppLanguage(null)).toBe(false);
  });

  it("normalizeEnabledLanguages quita duplicados y ordena", () => {
    expect(normalizeEnabledLanguages(["it", "en", "es", "en", "eu"])).toEqual(["es", "eu", "en", "it"]);
    expect(normalizeEnabledLanguages([])).toEqual([]);
  });

  it("getLanguageSettingsProblem: es obligatorio y default ∈ enabled", () => {
    expect(getLanguageSettingsProblem(["es", "en"], "en")).toBeNull();
    expect(getLanguageSettingsProblem(["en"], "en")).toBe("base_language_required");
    expect(getLanguageSettingsProblem(["es", "en"], "fr")).toBe("default_not_enabled");
  });
});

describe("enabledLanguagesSchema", () => {
  it("sale normalizado", () => {
    expect(enabledLanguagesSchema.parse(["fr", "es", "fr"])).toEqual(["es", "fr"]);
  });

  it("rechaza con invalid_languages: idioma desconocido, sin es o no array", () => {
    for (const input of [["es", "pt"], ["en"], [], "es", [null]]) {
      const result = enabledLanguagesSchema.safeParse(input);
      expect(result.success).toBe(false);
      expect(result.error?.issues[0]?.message).toBe("invalid_languages");
    }
  });
});
