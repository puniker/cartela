import { APP_LANGUAGES } from "@cartela/shared/languages";
import { describe, expect, it } from "vitest";

import { MENU_TEXTS, getMenuLanguageName, getMenuTexts, type MenuTexts } from "./menu-i18n";

const KEYS: (keyof MenuTexts)[] = [
  "language",
  "categories",
  "allergens",
  "marketPrice",
  "allergyNotice",
  "untranslatedNote",
  "emptyMenuTitle",
  "emptyMenu",
  "unpublishedTitle",
  "unpublished",
  "madeWith",
  "back",
  "close",
  "next",
  "previous",
  "position",
  "dishCountOne",
  "dishCountOther",
  "drinkCountOne",
  "drinkCountOther",
  "soldOut",
  "untranslatedItem",
  "languageSheetTitle",
  "languageSheetNote",
  "contains",
];

describe("textos fijos de la carta", () => {
  it("existen exactamente los 8 idiomas del enum", () => {
    expect(Object.keys(MENU_TEXTS).sort()).toEqual([...APP_LANGUAGES].sort());
  });

  it.each(APP_LANGUAGES)("%s tiene todas las claves con texto no vacío y ninguna de más", (lang) => {
    const texts = getMenuTexts(lang);
    expect(Object.keys(texts).sort()).toEqual([...KEYS].sort());
    for (const key of KEYS) {
      expect(texts[key].trim(), `${lang}.${key}`).not.toBe("");
    }
  });

  it("ya no hay textos de tema (la carta no tiene claro ni oscuro)", () => {
    for (const lang of APP_LANGUAGES) {
      expect(getMenuTexts(lang)).not.toHaveProperty("themeToggle");
      expect(getMenuTexts(lang)).not.toHaveProperty("themeNames");
    }
  });

  it("coincide con la tabla de diseño en valores clave", () => {
    expect(getMenuTexts("es").marketPrice).toBe("Según mercado");
    expect(getMenuTexts("en").untranslatedNote).toBe("Some items are only available in Spanish.");
    expect(getMenuTexts("de").marketPrice).toBe("Tagespreis");
    expect(getMenuTexts("eu").allergens).toBe("Alergenoak");
    expect(getMenuTexts("ca").allergens).toBe("Al·lèrgens");
    // Estado «Carta no disponible» (Lc0Uc).
    expect(getMenuTexts("es").unpublishedTitle.replace("{name}", "Bar Txoko")).toBe(
      "La carta de Bar Txoko no está disponible ahora",
    );
    expect(getMenuTexts("es").unpublished).toBe(
      "El local la ha ocultado un momento. Pregunta al personal por la carta del día.",
    );
  });

  it("pie «hecha con Cartela» (spec rediseno-v4 D9): textos del diseño y marca en cada idioma", () => {
    expect(APP_LANGUAGES.map((lang) => getMenuTexts(lang).madeWith.replace("{brand}", "Cartela"))).toEqual([
      "Carta digital hecha con Cartela",
      "Cartelarekin egindako karta digitala",
      "Carta digital feta amb Cartela",
      "Carta dixital feita con Cartela",
      "Digital menu made with Cartela",
      "Carte numérique créée avec Cartela",
      "Digitale Speisekarte erstellt mit Cartela",
      "Menù digitale creato con Cartela",
    ]);
    // En euskera el enlace va al principio.
    expect(getMenuTexts("eu").madeWith.startsWith("{brand}")).toBe(true);
  });

  it("los textos con huecos los llevan en todos los idiomas", () => {
    for (const lang of APP_LANGUAGES) {
      const t = getMenuTexts(lang);
      expect(t.position, lang).toMatch(/\{current\}.*\{total\}/);
      expect(t.dishCountOther, lang).toContain("{n}");
      expect(t.drinkCountOther, lang).toContain("{n}");
      expect(t.emptyMenuTitle, lang).toContain("{name}");
      expect(t.unpublishedTitle, lang).toContain("{name}");
      expect(t.languageSheetNote, lang).toContain("{name}");
      expect(t.madeWith.match(/\{brand\}/g), lang).toHaveLength(1);
    }
  });

  it("los textos son distintos del castellano salvo coincidencias reales", () => {
    // Detecta copias olvidadas: el aviso de alergias debe estar traducido en todos.
    const notices = APP_LANGUAGES.map((lang) => getMenuTexts(lang).allergyNotice);
    expect(new Set(notices).size).toBe(APP_LANGUAGES.length);
  });

  it("ningún texto menciona tickets, facturas, pagos ni pedidos", () => {
    const all = APP_LANGUAGES.flatMap((lang) => Object.values(getMenuTexts(lang)))
      .join(" ")
      .toLowerCase();
    expect(all).not.toMatch(/ticket|factura|invoice|pagar|payment|iva\b|carrito|pedido|añadir/);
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
