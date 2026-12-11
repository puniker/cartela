import { APP_LANGUAGES, BASE_LANGUAGE, isAppLanguage, type AppLanguage } from "@cartela/shared/languages";

import { MENU_AUTO_LANG } from "./languages";

/**
 * Parsea `Accept-Language` y devuelve los códigos primarios ordenados por preferencia (q).
 * "de-DE,de;q=0.9,en;q=0.8" → ["de", "de", "en"] (los duplicados no molestan).
 */
export function parseAcceptLanguage(header: string | null | undefined): string[] {
  if (!header) return [];
  return header
    .split(",")
    .map((part, index) => {
      const [tag = "", ...params] = part.trim().split(";");
      const qParam = params.map((p) => p.trim()).find((p) => p.startsWith("q="));
      const q = qParam ? Number.parseFloat(qParam.slice(2)) : 1;
      return {
        lang: tag.trim().toLowerCase().split("-")[0] ?? "",
        q: Number.isFinite(q) ? q : 0,
        index,
      };
    })
    .filter((entry) => entry.lang !== "" && entry.lang !== "*" && entry.q > 0)
    .sort((a, b) => b.q - a.q || a.index - b.index)
    .map((entry) => entry.lang);
}

/**
 * Idioma de la carta a partir de la petición (lo usa el proxy, sin llamar a la API):
 * cookie `carta_lang` → `Accept-Language` → `null` (el proxy reescribe a `auto`
 * y la página aplica el `default_language` del negocio y, en último término, `es`).
 */
export function resolveRequestLanguage(
  cookieValue: string | null | undefined,
  acceptLanguage: string | null | undefined,
): AppLanguage | null {
  if (isAppLanguage(cookieValue)) return cookieValue;
  for (const lang of parseAcceptLanguage(acceptLanguage)) {
    if (isAppLanguage(lang)) return lang;
  }
  return null;
}

/**
 * Idioma con el que se pinta la carta, dado el segmento `[lang]` y la config del negocio.
 * - Si el segmento es un idioma activo del negocio, ese.
 * - Si no (`auto`, idioma desactivado o inválido): `default_language` si está activo; si no, `es`.
 */
export function resolveMenuLanguage(
  requested: string,
  business: { default_language: AppLanguage; enabled_languages: readonly AppLanguage[] },
): AppLanguage {
  const enabled = business.enabled_languages.filter(isAppLanguage);
  if (requested !== MENU_AUTO_LANG && isAppLanguage(requested) && enabled.includes(requested)) {
    return requested;
  }
  if (enabled.includes(business.default_language)) return business.default_language;
  return BASE_LANGUAGE;
}

/** Ordena una lista de idiomas según el orden canónico del enum. */
export function sortLanguages(langs: readonly AppLanguage[]): AppLanguage[] {
  return APP_LANGUAGES.filter((l) => langs.includes(l));
}
