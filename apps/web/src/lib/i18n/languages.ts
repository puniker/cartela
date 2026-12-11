import type { AppLanguage } from "@cartela/shared/languages";

/*
 * Nombres de los idiomas de la carta para la UI. Los códigos, el orden canónico y el idioma
 * base (`APP_LANGUAGES`, `BASE_LANGUAGE`, `isAppLanguage`) vienen de `@cartela/shared/languages`.
 */

/**
 * Segmento interno que usa el proxy cuando ni la cookie `carta_lang` ni `Accept-Language`
 * dan un idioma soportado: `/c/[slug]` → `/c/[slug]/auto`. La página debe resolverlo
 * con el `default_language` del negocio (ver `resolveMenuLanguage`).
 */
export const MENU_AUTO_LANG = "auto";

export type LanguageInfo = {
  code: AppLanguage;
  /** Nombre en su propio idioma (selector de la carta pública). */
  nativeName: string;
  /** Nombre en castellano (panel). */
  spanishName: string;
};

export const LANGUAGES: readonly LanguageInfo[] = [
  { code: "es", nativeName: "Español", spanishName: "Castellano" },
  { code: "eu", nativeName: "Euskara", spanishName: "Euskera" },
  { code: "ca", nativeName: "Català", spanishName: "Catalán" },
  { code: "gl", nativeName: "Galego", spanishName: "Gallego" },
  { code: "en", nativeName: "English", spanishName: "Inglés" },
  { code: "fr", nativeName: "Français", spanishName: "Francés" },
  { code: "de", nativeName: "Deutsch", spanishName: "Alemán" },
  { code: "it", nativeName: "Italiano", spanishName: "Italiano" },
];

export function getLanguageInfo(code: AppLanguage): LanguageInfo {
  return LANGUAGES.find((l) => l.code === code) ?? LANGUAGES[0]!;
}
