import { BASE_LANGUAGE, type AppLanguage } from "@cartela/shared/languages";

/*
 * Textos propios de la plantilla (spec §3.3.7): completos en los 8 idiomas, con fallback a `es`.
 * Los comunes (alérgenos, «Según mercado», aviso de alergias…) vienen en `texts` (MenuTexts).
 */

export type BaseTexts = {
  /** Enlace del pie a la cabecera de la carta. */
  backToTop: string;
};

export const BASE_TEXTS: Readonly<Record<AppLanguage, BaseTexts>> = {
  es: { backToTop: "Volver arriba" },
  eu: { backToTop: "Gora itzuli" },
  ca: { backToTop: "Torna a dalt" },
  gl: { backToTop: "Volver arriba" },
  en: { backToTop: "Back to top" },
  fr: { backToTop: "Retour en haut" },
  de: { backToTop: "Nach oben" },
  it: { backToTop: "Torna su" },
};

export function getBaseTexts(lang: AppLanguage): BaseTexts {
  return BASE_TEXTS[lang] ?? BASE_TEXTS[BASE_LANGUAGE];
}
