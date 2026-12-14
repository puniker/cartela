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
  /** Carta sin categorías con platos (visibles): título, con `{name}` (el local). */
  emptyMenuTitle: string;
  /** Carta sin categorías con platos (visibles): texto bajo el título. */
  emptyMenu: string;
  /** Carta oculta desde Ajustes (estado «Carta no disponible», Lc0Uc): título, con `{name}` (el local). */
  unpublishedTitle: string;
  /** Carta oculta: texto bajo el título. */
  unpublished: string;
  /**
   * Pie «hecha con Cartela» (spec rediseno-v4 D9): `{brand}` es el enlace a la landing. En
   * euskera va al principio y pegado al sufijo («Cartelarekin…»).
   */
  madeWith: string;
  /** Volver (de una vista a la anterior). */
  back: string;
  /** Cerrar una hoja o vista. */
  close: string;
  /** Plato siguiente. */
  next: string;
  /** Plato anterior. */
  previous: string;
  /** Posición en una lista: `{current}` y `{total}` (`fillText`). */
  position: string;
  /** «1 plato» (`dishCount`). */
  dishCountOne: string;
  /** «{n} platos». */
  dishCountOther: string;
  /** «1 bebida» (categorías de bebidas). */
  drinkCountOne: string;
  /** «{n} bebidas». */
  drinkCountOther: string;
  /** Etiqueta de un plato agotado. */
  soldOut: string;
  /** Nota de un plato sin traducir (nunca en `es`). */
  untranslatedItem: string;
  /** Título de la hoja de idiomas (y nombre accesible del selector). */
  languageSheetTitle: string;
  /** Nota de la hoja de idiomas, con `{name}` (el local). */
  languageSheetNote: string;
  /** Encabezado de los alérgenos en la ficha de un plato. */
  contains: string;
};

export const MENU_TEXTS: Readonly<Record<AppLanguage, MenuTexts>> = {
  es: {
    language: "Idioma",
    categories: "Categorías",
    allergens: "Alérgenos",
    marketPrice: "Según mercado",
    allergyNotice: "Si tienes alguna alergia o intolerancia, pregunta al personal.",
    // No se muestra nunca en castellano (no hay fallback); se rellena para que la tabla esté completa.
    untranslatedNote: "Algunos textos solo están en castellano.",
    emptyMenuTitle: "{name} aún está preparando su carta",
    emptyMenu: "Vuelve a escanear el QR en unos minutos.",
    unpublishedTitle: "La carta de {name} no está disponible ahora",
    unpublished: "El local la ha ocultado un momento. Pregunta al personal por la carta del día.",
    madeWith: "Carta digital hecha con {brand}",
    back: "Volver",
    close: "Cerrar",
    next: "Siguiente",
    previous: "Anterior",
    position: "{current} de {total}",
    dishCountOne: "1 plato",
    dishCountOther: "{n} platos",
    drinkCountOne: "1 bebida",
    drinkCountOther: "{n} bebidas",
    soldOut: "Agotado",
    untranslatedItem: "Sin traducir · se muestra en castellano",
    languageSheetTitle: "Idioma de la carta",
    languageSheetNote: "Los alérgenos están traducidos de forma oficial. Los platos los traduce {name}.",
    contains: "Contiene",
  },
  eu: {
    language: "Hizkuntza",
    categories: "Kategoriak",
    allergens: "Alergenoak",
    marketPrice: "Merkatuaren arabera",
    allergyNotice: "Alergia edo intolerantziaren bat baduzu, galdetu langileei.",
    untranslatedNote: "Testu batzuk gaztelaniaz baino ez daude.",
    emptyMenuTitle: "{name} karta prestatzen ari da oraindik",
    emptyMenu: "Eskaneatu QR kodea berriro minutu batzuk barru.",
    unpublishedTitle: "{name} lokalaren karta ez dago eskuragarri orain",
    unpublished: "Lokalak une batez ezkutatu du. Galdetu langileei eguneko kartaz.",
    madeWith: "{brand}rekin egindako karta digitala",
    back: "Itzuli",
    close: "Itxi",
    next: "Hurrengoa",
    previous: "Aurrekoa",
    position: "{current} / {total}",
    dishCountOne: "Plater 1",
    dishCountOther: "{n} plater",
    drinkCountOne: "Edari 1",
    drinkCountOther: "{n} edari",
    soldOut: "Agortuta",
    untranslatedItem: "Itzuli gabe · gaztelaniaz",
    languageSheetTitle: "Kartaren hizkuntza",
    languageSheetNote: "Alergenoak modu ofizialean itzulita daude. Platerak {name} lokalak itzultzen ditu.",
    contains: "Hauek ditu",
  },
  ca: {
    language: "Idioma",
    categories: "Categories",
    allergens: "Al·lèrgens",
    marketPrice: "Segons mercat",
    allergyNotice: "Si tens alguna al·lèrgia o intolerància, pregunta al personal.",
    untranslatedNote: "Alguns textos només estan en castellà.",
    emptyMenuTitle: "{name} encara està preparant la seva carta",
    emptyMenu: "Torna a escanejar el QR d'aquí a uns minuts.",
    unpublishedTitle: "La carta de {name} no està disponible ara",
    unpublished: "El local l'ha amagat un moment. Pregunta al personal per la carta del dia.",
    madeWith: "Carta digital feta amb {brand}",
    back: "Tornar",
    close: "Tanca",
    next: "Següent",
    previous: "Anterior",
    position: "{current} de {total}",
    dishCountOne: "1 plat",
    dishCountOther: "{n} plats",
    drinkCountOne: "1 beguda",
    drinkCountOther: "{n} begudes",
    soldOut: "Exhaurit",
    untranslatedItem: "Sense traduir · es mostra en castellà",
    languageSheetTitle: "Idioma de la carta",
    languageSheetNote: "Els al·lèrgens estan traduïts de manera oficial. Els plats els tradueix {name}.",
    contains: "Conté",
  },
  gl: {
    language: "Idioma",
    categories: "Categorías",
    allergens: "Alérxenos",
    marketPrice: "Segundo mercado",
    allergyNotice: "Se tes algunha alerxia ou intolerancia, pregunta ao persoal.",
    untranslatedNote: "Algúns textos só están en castelán.",
    emptyMenuTitle: "{name} aínda está a preparar a súa carta",
    emptyMenu: "Volve escanear o QR nuns minutos.",
    unpublishedTitle: "A carta de {name} non está dispoñible agora",
    unpublished: "O local ocultouna un momento. Pregunta ao persoal pola carta do día.",
    madeWith: "Carta dixital feita con {brand}",
    back: "Volver",
    close: "Pechar",
    next: "Seguinte",
    previous: "Anterior",
    position: "{current} de {total}",
    dishCountOne: "1 prato",
    dishCountOther: "{n} pratos",
    drinkCountOne: "1 bebida",
    drinkCountOther: "{n} bebidas",
    soldOut: "Esgotado",
    untranslatedItem: "Sen traducir · móstrase en castelán",
    languageSheetTitle: "Idioma da carta",
    languageSheetNote: "Os alérxenos están traducidos de forma oficial. Os pratos tradúceos {name}.",
    contains: "Contén",
  },
  en: {
    language: "Language",
    categories: "Categories",
    allergens: "Allergens",
    marketPrice: "Market price",
    allergyNotice: "If you have any allergy or intolerance, please ask our staff.",
    untranslatedNote: "Some items are only available in Spanish.",
    emptyMenuTitle: "{name} is still preparing its menu",
    emptyMenu: "Scan the QR code again in a few minutes.",
    unpublishedTitle: "{name}'s menu isn't available right now",
    unpublished: "The venue has hidden it for a moment. Please ask the staff for today's menu.",
    madeWith: "Digital menu made with {brand}",
    back: "Back",
    close: "Close",
    next: "Next",
    previous: "Previous",
    position: "{current} of {total}",
    dishCountOne: "1 dish",
    dishCountOther: "{n} dishes",
    drinkCountOne: "1 drink",
    drinkCountOther: "{n} drinks",
    soldOut: "Sold out",
    untranslatedItem: "Not yet translated · shown in Spanish",
    languageSheetTitle: "Menu language",
    languageSheetNote: "Allergens are officially translated. Dishes are translated by {name}.",
    contains: "Contains",
  },
  fr: {
    language: "Langue",
    categories: "Catégories",
    allergens: "Allergènes",
    marketPrice: "Prix du marché",
    allergyNotice: "Si vous avez une allergie ou une intolérance, demandez au personnel.",
    untranslatedNote: "Certains textes ne sont disponibles qu'en espagnol.",
    emptyMenuTitle: "{name} prépare encore sa carte",
    emptyMenu: "Scannez à nouveau le QR code dans quelques minutes.",
    unpublishedTitle: "La carte de {name} n'est pas disponible pour le moment",
    unpublished: "L'établissement l'a masquée un instant. Demandez la carte du jour au personnel.",
    madeWith: "Carte numérique créée avec {brand}",
    back: "Retour",
    close: "Fermer",
    next: "Suivant",
    previous: "Précédent",
    position: "{current} sur {total}",
    dishCountOne: "1 plat",
    dishCountOther: "{n} plats",
    drinkCountOne: "1 boisson",
    drinkCountOther: "{n} boissons",
    soldOut: "Épuisé",
    untranslatedItem: "Pas encore traduit · affiché en espagnol",
    languageSheetTitle: "Langue de la carte",
    languageSheetNote: "Les allergènes sont traduits officiellement. Les plats sont traduits par {name}.",
    contains: "Contient",
  },
  de: {
    language: "Sprache",
    categories: "Kategorien",
    allergens: "Allergene",
    marketPrice: "Tagespreis",
    allergyNotice: "Bei Allergien oder Unverträglichkeiten fragen Sie bitte unser Personal.",
    untranslatedNote: "Einige Texte sind nur auf Spanisch verfügbar.",
    emptyMenuTitle: "{name} bereitet die Speisekarte noch vor",
    emptyMenu: "Scannen Sie den QR-Code in ein paar Minuten erneut.",
    unpublishedTitle: "Die Speisekarte von {name} ist gerade nicht verfügbar",
    unpublished: "Das Lokal hat sie kurz ausgeblendet. Fragen Sie bitte das Personal nach der Tageskarte.",
    madeWith: "Digitale Speisekarte erstellt mit {brand}",
    back: "Zurück",
    close: "Schließen",
    next: "Weiter",
    previous: "Vorherige",
    position: "{current} von {total}",
    dishCountOne: "1 Gericht",
    dishCountOther: "{n} Gerichte",
    drinkCountOne: "1 Getränk",
    drinkCountOther: "{n} Getränke",
    soldOut: "Ausverkauft",
    untranslatedItem: "Noch nicht übersetzt · auf Spanisch",
    languageSheetTitle: "Sprache der Speisekarte",
    languageSheetNote: "Die Allergene sind offiziell übersetzt. Die Gerichte übersetzt {name}.",
    contains: "Enthält",
  },
  it: {
    language: "Lingua",
    categories: "Categorie",
    allergens: "Allergeni",
    marketPrice: "Prezzo di mercato",
    allergyNotice: "Se hai allergie o intolleranze, chiedi al personale.",
    untranslatedNote: "Alcuni testi sono disponibili solo in spagnolo.",
    emptyMenuTitle: "{name} sta ancora preparando il menù",
    emptyMenu: "Scansiona di nuovo il QR tra qualche minuto.",
    unpublishedTitle: "Il menù di {name} non è disponibile in questo momento",
    unpublished: "Il locale l'ha nascosto per un momento. Chiedi al personale il menù del giorno.",
    madeWith: "Menù digitale creato con {brand}",
    back: "Indietro",
    close: "Chiudi",
    next: "Successivo",
    previous: "Precedente",
    position: "{current} di {total}",
    dishCountOne: "1 piatto",
    dishCountOther: "{n} piatti",
    drinkCountOne: "1 bevanda",
    drinkCountOther: "{n} bevande",
    soldOut: "Esaurito",
    untranslatedItem: "Non ancora tradotto · mostrato in spagnolo",
    languageSheetTitle: "Lingua del menù",
    languageSheetNote: "Gli allergeni sono tradotti ufficialmente. I piatti li traduce {name}.",
    contains: "Contiene",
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
