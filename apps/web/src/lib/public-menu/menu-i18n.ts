import type { AppLanguage } from "@cartela/shared/languages";

import { getLanguageInfo } from "@/lib/i18n/languages";

/**
 * Textos fijos de la carta pública en los 8 idiomas (design/plantillas-carta.md §7).
 * No se traducen automáticamente ni los edita el usuario.
 * Pendiente: revisión por hablante nativo (euskera y gallego en especial) antes de producción.
 */
export type MenuTexts = {
  /** Etiqueta del selector de idioma. */
  language: string;
  /** `aria-label` de la barra de categorías. */
  categories: string;
  /** `aria-label` de la lista de alérgenos de un plato. */
  allergens: string;
  /** Precio `null` en la base de datos. */
  marketPrice: string;
  /** Aviso fijo del pie. */
  allergyNotice: string;
  /** Nota cuando algún texto se muestra en castellano por falta de traducción (nunca en `es`). */
  untranslatedNote: string;
  /** Carta sin categorías con platos disponibles. */
  emptyMenu: string;
  /** Atribución del pie. */
  poweredBy: string;
  /** `aria-label` del botón de tema; se completa con el tema actual: "Cambiar tema (claro)". */
  themeToggle: string;
  /** Nombre de cada opción de tema. */
  themeNames: Readonly<Record<MenuThemeChoice, string>>;
};

export type MenuThemeChoice = "system" | "light" | "dark";

export const MENU_TEXTS: Readonly<Record<AppLanguage, MenuTexts>> = {
  es: {
    language: "Idioma",
    categories: "Categorías",
    allergens: "Alérgenos",
    marketPrice: "Según mercado",
    allergyNotice: "Si tienes alguna alergia o intolerancia, pregunta al personal.",
    // No se muestra nunca en castellano (no hay fallback); se rellena para que la tabla esté completa.
    untranslatedNote: "Algunos textos solo están en castellano.",
    emptyMenu: "Esta carta se está preparando. Vuelve a mirarla en un rato.",
    poweredBy: "Carta digital con Cartela",
    themeToggle: "Cambiar tema",
    themeNames: { system: "sistema", light: "claro", dark: "oscuro" },
  },
  eu: {
    language: "Hizkuntza",
    categories: "Kategoriak",
    allergens: "Alergenoak",
    marketPrice: "Merkatuaren arabera",
    allergyNotice: "Alergia edo intolerantziaren bat baduzu, galdetu langileei.",
    untranslatedNote: "Testu batzuk gaztelaniaz baino ez daude.",
    emptyMenu: "Karta hau prestatzen ari gara. Begiratu berriro geroago.",
    poweredBy: "Karta digitala Cartela-rekin",
    themeToggle: "Gaia aldatu",
    themeNames: { system: "sistemarena", light: "argia", dark: "iluna" },
  },
  ca: {
    language: "Idioma",
    categories: "Categories",
    allergens: "Al·lèrgens",
    marketPrice: "Segons mercat",
    allergyNotice: "Si tens alguna al·lèrgia o intolerància, pregunta al personal.",
    untranslatedNote: "Alguns textos només estan en castellà.",
    emptyMenu: "Aquesta carta s'està preparant. Torna-hi d'aquí a una estona.",
    poweredBy: "Carta digital amb Cartela",
    themeToggle: "Canvia el tema",
    themeNames: { system: "sistema", light: "clar", dark: "fosc" },
  },
  gl: {
    language: "Idioma",
    categories: "Categorías",
    allergens: "Alérxenos",
    marketPrice: "Segundo mercado",
    allergyNotice: "Se tes algunha alerxia ou intolerancia, pregunta ao persoal.",
    untranslatedNote: "Algúns textos só están en castelán.",
    emptyMenu: "Esta carta estase a preparar. Volve mirala nun anaco.",
    poweredBy: "Carta dixital con Cartela",
    themeToggle: "Cambiar o tema",
    themeNames: { system: "sistema", light: "claro", dark: "escuro" },
  },
  en: {
    language: "Language",
    categories: "Categories",
    allergens: "Allergens",
    marketPrice: "Market price",
    allergyNotice: "If you have any allergy or intolerance, please ask our staff.",
    untranslatedNote: "Some items are only available in Spanish.",
    emptyMenu: "This menu is being prepared. Please check back soon.",
    poweredBy: "Digital menu by Cartela",
    themeToggle: "Change theme",
    themeNames: { system: "system", light: "light", dark: "dark" },
  },
  fr: {
    language: "Langue",
    categories: "Catégories",
    allergens: "Allergènes",
    marketPrice: "Prix du marché",
    allergyNotice: "Si vous avez une allergie ou une intolérance, demandez au personnel.",
    untranslatedNote: "Certains textes ne sont disponibles qu'en espagnol.",
    emptyMenu: "Cette carte est en préparation. Revenez dans un instant.",
    poweredBy: "Carte digitale par Cartela",
    themeToggle: "Changer de thème",
    themeNames: { system: "système", light: "clair", dark: "sombre" },
  },
  de: {
    language: "Sprache",
    categories: "Kategorien",
    allergens: "Allergene",
    marketPrice: "Tagespreis",
    allergyNotice: "Bei Allergien oder Unverträglichkeiten fragen Sie bitte unser Personal.",
    untranslatedNote: "Einige Texte sind nur auf Spanisch verfügbar.",
    emptyMenu: "Diese Speisekarte wird gerade vorbereitet. Schauen Sie bald wieder vorbei.",
    poweredBy: "Digitale Speisekarte mit Cartela",
    themeToggle: "Design wechseln",
    themeNames: { system: "System", light: "hell", dark: "dunkel" },
  },
  it: {
    language: "Lingua",
    categories: "Categorie",
    allergens: "Allergeni",
    marketPrice: "Prezzo di mercato",
    allergyNotice: "Se hai allergie o intolleranze, chiedi al personale.",
    untranslatedNote: "Alcuni testi sono disponibili solo in spagnolo.",
    emptyMenu: "Questo menù è in preparazione. Torna a guardarlo tra poco.",
    poweredBy: "Menù digitale con Cartela",
    themeToggle: "Cambia tema",
    themeNames: { system: "sistema", light: "chiaro", dark: "scuro" },
  },
};

/** Textos fijos de la carta en un idioma (siempre existe: el tipo cubre los 8). */
export function getMenuTexts(lang: AppLanguage): MenuTexts {
  return MENU_TEXTS[lang];
}

/**
 * Nombre del idioma en su propia lengua para el selector (design §1.2).
 * El castellano se muestra como "Castellano" (no "Español"): convive con euskera, catalán y gallego.
 */
export function getMenuLanguageName(code: AppLanguage): string {
  return code === "es" ? "Castellano" : getLanguageInfo(code).nativeName;
}
