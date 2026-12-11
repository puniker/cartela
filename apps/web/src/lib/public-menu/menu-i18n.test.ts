import { APP_LANGUAGES } from "@cartela/shared/languages";
import { describe, expect, it } from "vitest";

import { MENU_TEXTS, getMenuLanguageName, getMenuTexts, type MenuTexts } from "./menu-i18n";

type StringKey = { [K in keyof MenuTexts]: MenuTexts[K] extends string ? K : never }[keyof MenuTexts];

const KEYS: StringKey[] = [
  "language",
  "categories",
  "allergens",
  "marketPrice",
  "allergyNotice",
  "untranslatedNote",
  "emptyMenu",
  "poweredBy",
  "themeToggle",
];

describe("textos fijos de la carta", () => {
  it("existen exactamente los 8 idiomas del enum", () => {
    expect(Object.keys(MENU_TEXTS).sort()).toEqual([...APP_LANGUAGES].sort());
  });

  it.each(APP_LANGUAGES)("%s tiene todas las claves con texto no vacío y ninguna de más", (lang) => {
    const texts = getMenuTexts(lang);
    expect(Object.keys(texts).sort()).toEqual([...KEYS, "themeNames"].sort());
    for (const key of KEYS) {
      expect(texts[key].trim(), `${lang}.${key}`).not.toBe("");
    }
    expect(Object.keys(texts.themeNames).sort()).toEqual(["dark", "light", "system"]);
    for (const name of Object.values(texts.themeNames)) expect(name.trim(), `${lang}.themeNames`).not.toBe("");
  });

  it("coincide con la tabla de diseño en valores clave", () => {
    expect(getMenuTexts("es").marketPrice).toBe("Según mercado");
    expect(getMenuTexts("en").untranslatedNote).toBe("Some items are only available in Spanish.");
    expect(getMenuTexts("de").marketPrice).toBe("Tagespreis");
    expect(getMenuTexts("eu").allergens).toBe("Alergenoak");
    expect(getMenuTexts("ca").allergens).toBe("Al·lèrgens");
    expect(getMenuTexts("gl").poweredBy).toBe("Carta dixital con Cartela");
  });

  it("los textos son distintos del castellano salvo coincidencias reales", () => {
    // Detecta copias olvidadas: el aviso de alergias debe estar traducido en todos.
    const notices = APP_LANGUAGES.map((lang) => getMenuTexts(lang).allergyNotice);
    expect(new Set(notices).size).toBe(APP_LANGUAGES.length);
  });

  it("ningún texto menciona tickets, facturas ni pagos", () => {
    const all = APP_LANGUAGES.flatMap((lang) => {
        const { themeNames, ...texts } = getMenuTexts(lang);
        return [...Object.values(texts), ...Object.values(themeNames)];
      })
      .join(" ").toLowerCase();
    expect(all).not.toMatch(/ticket|factura|invoice|pagar|payment|iva\b/);
  });
});

describe("nombres de idioma del selector", () => {
  it("cada idioma en su propia lengua; castellano como 'Castellano'", () => {
    expect(APP_LANGUAGES.map(getMenuLanguageName)).toEqual([
      "Castellano",
      "Euskara",
      "Català",
      "Galego",
      "English",
      "Français",
      "Deutsch",
      "Italiano",
    ]);
  });
});
