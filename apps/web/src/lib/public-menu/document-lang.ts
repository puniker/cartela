import type { AppLanguage } from "@cartela/shared/languages";

/*
 * Idioma del documento (`<html lang>`, WCAG 3.1.1) en la carta pública.
 *
 * Hay un único root layout (`app/layout.tsx`) con `<html lang="es">` para todo el sitio. La carta
 * fija el idioma de su URL así:
 * 1. Un script en línea al principio del <body> (`DocumentLang`), que se ejecuta al analizar el
 *    HTML, antes del primer pintado y antes de hidratar: lectores de pantalla y buscadores que
 *    ejecutan JS ven el idioma correcto desde el principio.
 * 2. Una isla mínima (`DocumentLangSync`) que lo mantiene en las navegaciones de cliente (p. ej.
 *    el enlace «Cartela» del pie, `next/link`) y lo devuelve a `SITE_LANG` al salir de la carta:
 *    React no vuelve a escribir un atributo de <html> cuyo valor no ha cambiado.
 * La raíz de la carta sigue llevando también su `lang`, así que sin JS el contenido está marcado.
 *
 * Alternativa descartada por ahora: un root layout propio para `/c/[slug]/[lang]` con
 * `<html lang={lang}>`. Exige que no exista `app/layout.tsx`, es decir, mover todo el resto del
 * sitio (landing, acceso, onboarding, panel, vista previa…) a un route group `app/(sitio)/` con su
 * propio root layout. Ver el informe del lote B (rediseño v4) para el plan.
 */

/** Idioma del sitio (root layout). */
export const SITE_LANG = "es";

/** Código del script en línea que fija `<html lang>`; `lang` es un código de idioma validado. */
export function documentLangScript(lang: AppLanguage): string {
  // JSON escapado para un <script>: un código de idioma nunca lleva `<`, pero por si acaso.
  return `document.documentElement.lang=${JSON.stringify(lang).replace(/</g, "\\u003c")};`;
}
