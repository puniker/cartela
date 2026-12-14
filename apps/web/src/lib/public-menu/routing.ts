import { isAppLanguage, type AppLanguage } from "@cartela/shared/languages";
import { SLUG_MAX_LENGTH, SLUG_MIN_LENGTH, SLUG_PATTERN } from "@cartela/shared/slug";

import { MENU_AUTO_LANG } from "@/lib/i18n/languages";
import { resolveMenuLanguage } from "@/lib/i18n/resolve-language";

/**
 * Único parámetro que devuelve `generateStaticParams` (Cache Components exige al menos uno).
 * No cumple el formato de slug, así que la página responde 404 sin llamar a la API.
 */
export const PLACEHOLDER_SLUG = "__placeholder__";

/**
 * URL pública de la carta. Sin idioma (o con `auto`, segmento interno del proxy) devuelve
 * `/c/<slug>`, la URL del QR, para que el proxy vuelva a elegir el idioma.
 */
export function menuPath(slug: string, lang?: string): string {
  if (!lang || lang === MENU_AUTO_LANG) return `/c/${slug}`;
  return `/c/${slug}/${encodeURIComponent(lang)}`;
}

/**
 * Slug de la URL listo para la API: en minúsculas y con el formato del contrato.
 * Devuelve `null` si no puede ser un slug (→ 404 sin llamar a la API).
 */
export function normalizeRouteSlug(raw: string): string | null {
  const slug = raw.trim().toLowerCase();
  if (slug.length < SLUG_MIN_LENGTH || slug.length > SLUG_MAX_LENGTH) return null;
  return SLUG_PATTERN.test(slug) ? slug : null;
}

export type MenuLanguageDecision =
  | { action: "render"; lang: AppLanguage }
  | { action: "redirect"; lang: AppLanguage };

/**
 * Qué hacer con el segmento `[lang]`:
 * - idioma activo del negocio → se pinta en ese idioma;
 * - `auto` (lo pone el proxy) → se pinta en el idioma resuelto, sin cambiar la URL;
 * - idioma desactivado o desconocido → redirección al idioma por defecto.
 */
export function decideMenuLanguage(
  requested: string,
  business: { defaultLanguage: AppLanguage; enabledLanguages: readonly AppLanguage[] },
): MenuLanguageDecision {
  const lang = resolveMenuLanguage(requested, {
    default_language: business.defaultLanguage,
    enabled_languages: business.enabledLanguages,
  });
  if (requested === MENU_AUTO_LANG || requested === lang) return { action: "render", lang };
  return { action: "redirect", lang };
}

/**
 * Idioma de la pantalla «Carta no disponible» (carta oculta, plan §6.5): la API no manda los
 * idiomas activos, así que se usa el de la URL si es uno de los 8 (lo eligió el proxy por la
 * cookie o el navegador, o el visitante) y, si no (`auto` o desconocido), el del negocio. Sin
 * redirecciones: son textos fijos de Cartela, no la carta.
 */
export function unpublishedMenuLanguage(requested: string, defaultLanguage: AppLanguage): AppLanguage {
  return isAppLanguage(requested) ? requested : defaultLanguage;
}
