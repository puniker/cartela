import type { AppLanguage } from "@cartela/shared/languages";
import { describe, expect, it } from "vitest";

import type { Translations } from "@/lib/i18n/translations";

import {
  dishTranslationLabel,
  isDishUntranslated,
  languageProgress,
  missingDishLanguages,
  pendingLabel,
  pendingTranslationCount,
  progressPercent,
} from "./progress";

const LANGS: AppLanguage[] = ["es", "eu", "en", "fr", "de"];

function dish(translations: Translations) {
  return { translations };
}

const complete = dish({
  es: { name: "Croquetas", description: "Cremosas" },
  eu: { name: "Kroketak", description: "Krematsuak" },
  en: { name: "Croquettes", description: "Creamy" },
  fr: { name: "Croquettes", description: "Crémeuses" },
  de: { name: "Kroketten", description: "Cremig" },
});
// Nombre en francés pero sin descripción: cuenta como pendiente en francés.
const noFrenchDescription = dish({
  es: { name: "Bacalao", description: "Confitado" },
  eu: { name: "Bakailaoa", description: "Konfitatua" },
  en: { name: "Cod", description: "Confit" },
  fr: { name: "Morue" },
  de: { name: "Kabeljau", description: "Konfiert" },
});
// Sin descripción en castellano: basta con el nombre.
const onlyNames = dish({ es: { name: "Gilda" }, eu: { name: "Gilda" }, en: { name: "Gilda" } });

describe("missingDishLanguages", () => {
  it("lista los idiomas activos (sin castellano) a los que les falta algo", () => {
    expect(missingDishLanguages(complete, LANGS)).toEqual([]);
    expect(missingDishLanguages(noFrenchDescription, LANGS)).toEqual(["fr"]);
    expect(missingDishLanguages(onlyNames, LANGS)).toEqual(["fr", "de"]);
  });

  it("ignora los idiomas desactivados", () => {
    expect(missingDishLanguages(onlyNames, ["es", "eu", "en"])).toEqual([]);
    expect(isDishUntranslated(onlyNames, ["es", "eu", "en"])).toBe(false);
    expect(isDishUntranslated(onlyNames, LANGS)).toBe(true);
  });
});

describe("dishTranslationLabel", () => {
  it("cuenta el castellano en el total", () => {
    expect(dishTranslationLabel(complete, LANGS)).toBe("Traducido a 5 de 5 idiomas");
  });

  it("nombra los idiomas que faltan en su propia lengua", () => {
    expect(dishTranslationLabel(noFrenchDescription, LANGS)).toBe("Falta: Français");
    expect(dishTranslationLabel(onlyNames, LANGS)).toBe("Faltan: Français, Deutsch");
    expect(dishTranslationLabel(dish({ es: { name: "Txuleta" } }), LANGS)).toBe("Faltan: Euskara, English y 2 más");
  });

  it("solo castellano: no hay nada que traducir", () => {
    expect(dishTranslationLabel(onlyNames, ["es"])).toBeNull();
    expect(dishTranslationLabel(onlyNames, [])).toBeNull();
  });
});

describe("languageProgress y pendingTranslationCount", () => {
  const dishes = [complete, noFrenchDescription, onlyNames];

  it("progreso por idioma, con los platos pendientes en orden", () => {
    expect(languageProgress(dishes, "fr")).toEqual({
      lang: "fr",
      translated: 1,
      total: 3,
      pending: [noFrenchDescription, onlyNames],
    });
    expect(languageProgress(dishes, "en")).toMatchObject({ translated: 3, total: 3, pending: [] });
    expect(languageProgress(dishes, "es")).toMatchObject({ translated: 3, pending: [] });
  });

  it("suma los pendientes de cada idioma activo", () => {
    // fr: 2, de: 1 (onlyNames).
    expect(pendingTranslationCount(dishes, LANGS)).toBe(3);
    expect(pendingTranslationCount(dishes, ["es"])).toBe(0);
    expect(pendingTranslationCount([], LANGS)).toBe(0);
  });

  it("porcentajes y etiquetas", () => {
    expect(progressPercent({ translated: 26, total: 32 })).toBe(81);
    expect(progressPercent({ translated: 0, total: 0 })).toBe(100);
    expect(pendingLabel(0)).toBe("Completo");
    expect(pendingLabel(1)).toBe("Falta 1");
    expect(pendingLabel(6)).toBe("Faltan 6");
  });
});
