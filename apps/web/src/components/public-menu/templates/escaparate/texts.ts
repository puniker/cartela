import type { AppLanguage } from "@cartela/shared/languages";

/**
 * Textos propios de Escaparate (spec §3.3.7), en los 8 idiomas. Los comunes (`back`, `close`,
 * `dishCountOne`…) están en `MenuTexts`. Pendiente de revisión nativa en eu y gl.
 */
export type EscaparateTexts = {
  /** Título de la rejilla de categorías en la portada. */
  menuHeading: string;
};

export const ESCAPARATE_TEXTS: Readonly<Record<AppLanguage, EscaparateTexts>> = {
  es: { menuHeading: "Nuestra carta" },
  eu: { menuHeading: "Gure karta" },
  ca: { menuHeading: "La nostra carta" },
  gl: { menuHeading: "A nosa carta" },
  en: { menuHeading: "Our menu" },
  fr: { menuHeading: "Notre carte" },
  de: { menuHeading: "Unsere Speisekarte" },
  it: { menuHeading: "Il nostro menù" },
};

/** Textos de Escaparate en `lang`, con fallback a castellano. */
export function getEscaparateTexts(lang: AppLanguage): EscaparateTexts {
  return ESCAPARATE_TEXTS[lang] ?? ESCAPARATE_TEXTS.es;
}
