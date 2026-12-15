import type { AppLanguage } from "@cartela/shared/languages";
import type { Metadata, Viewport } from "next";
import { notFound, permanentRedirect, redirect } from "next/navigation";

import { PublicMenu } from "@/components/public-menu/public-menu";
import { DocumentLang } from "@/components/public-menu/shared/document-lang";
import { deriveMenuColors } from "@/lib/menu-colors";
import { getAllergenCatalog, getPublicMenu } from "@/lib/public-menu/data";
import {
  PLACEHOLDER_SLUG,
  decideMenuLanguage,
  menuPath,
  normalizeRouteSlug,
} from "@/lib/public-menu/routing";
import { getMenuTemplateGround, resolveMenuDesign } from "@/lib/public-menu/template";
import type { PublicMenu as PublicMenuData } from "@/lib/public-menu/types";

import { MenuVisitBeacon } from "./_components/menu-visit-beacon";

/*
 * Carta pública `/c/[slug]/[lang]` (el proxy reescribe `/c/[slug]` aquí).
 *
 * Sin Partial Prefetching (next.config.ts), `params` y los datos se esperan FUERA de cualquier
 * <Suspense> (no hay loading.tsx): así `permanentRedirect` responde 308 y `notFound` 404 reales,
 * y cada URL queda como entrada ISR propia. Los datos vienen de funciones `'use cache'`
 * etiquetadas con `menu:<id>` / `menu-slug:<slug>`, que el panel invalida al guardar.
 */

/**
 * Ruta bloqueante a propósito (ver arriba), como el panel: sin esto, en desarrollo Next intenta
 * validar la navegación instantánea y, en un 404 (`notFound`), avisa por consola de que no puede.
 * Solo desactiva esa validación de desarrollo; no cambia el renderizado ni la caché.
 */
export const instant = false;

/** Cache Components exige al menos un parámetro; el placeholder responde 404 sin llamar a la API. */
export function generateStaticParams() {
  return [{ slug: PLACEHOLDER_SLUG, lang: "es" }];
}

type Params = PageProps<"/c/[slug]/[lang]">["params"];

type ResolvedMenu = { menu: PublicMenuData; lang: AppLanguage };

/**
 * Resuelve slug e idioma. Termina la petición con 404 (también la carta oculta), 308 (slug antiguo o no canónico)
 * o 307 (idioma desactivado → idioma por defecto). La comparten página, metadata y viewport;
 * `getPublicMenu` está cacheado, así que solo hay una llamada a la API.
 */
async function resolveMenu(params: Params): Promise<ResolvedMenu> {
  const { slug: rawSlug, lang: requestedLang } = await params;
  const slug = normalizeRouteSlug(rawSlug);
  if (!slug) notFound();

  const result = await getPublicMenu(slug);
  // Carta oculta: también 404 (no indexable); `layout.tsx` le da al `not-found` la pantalla
  // «Carta no disponible» con los datos del local.
  if (result.status === "not_found" || result.status === "unpublished") notFound();
  // Slug antiguo (QR impreso antes de un cambio de slug): 308 conservando el idioma pedido.
  if (result.status === "redirect") permanentRedirect(menuPath(result.redirectSlug, requestedLang));

  const { menu } = result;
  const decision = decideMenuLanguage(requestedLang, menu.business);
  // Idioma desactivado o desconocido: 307 (el administrador puede activarlo más adelante).
  if (decision.action === "redirect") redirect(menuPath(menu.business.slug, decision.lang));
  // Slug con mayúsculas u otra forma no canónica: 308 a la canónica.
  if (rawSlug !== menu.business.slug) permanentRedirect(menuPath(menu.business.slug, requestedLang));

  return { menu, lang: decision.lang };
}

export async function generateMetadata({ params }: PageProps<"/c/[slug]/[lang]">): Promise<Metadata> {
  const { menu, lang } = await resolveMenu(params);
  const { business } = menu;
  const languages = Object.fromEntries(
    business.enabledLanguages.map((code) => [code, menuPath(business.slug, code)]),
  );
  return {
    title: business.name,
    description: business.location ? `${business.name} · ${business.location}` : business.name,
    alternates: {
      canonical: menuPath(business.slug, lang),
      languages: { ...languages, "x-default": menuPath(business.slug) },
    },
    openGraph: { title: business.name, type: "website", locale: lang },
  };
}

export async function generateViewport({ params }: PageProps<"/c/[slug]/[lang]">): Promise<Viewport> {
  const { business } = (await resolveMenu(params)).menu;
  // Barra del navegador con el color principal del local, derivado con la paleta fija de la
  // plantilla y los colores del negocio (un solo valor: la carta no tiene claro ni oscuro).
  const design = resolveMenuDesign(business.templateId, {
    primary: business.primaryColor,
    accent: business.accentColor,
    background: business.backgroundColor,
    font: business.fontFamily,
  });
  const colors = deriveMenuColors(design.primary, {
    ground: getMenuTemplateGround(business.templateId),
    accent: design.accent,
    background: design.background,
  });
  return { themeColor: colors.primary };
}

export default async function PublicMenuPage({ params }: PageProps<"/c/[slug]/[lang]">) {
  // El catálogo se pide en paralelo solo si el slug puede existir: el placeholder del build
  // (y cualquier slug mal formado) responde 404 sin llamar a la API.
  const { slug } = await params;
  const catalog = normalizeRouteSlug(slug) ? getAllergenCatalog() : Promise.resolve([]);
  const [{ menu, lang }, allergenCatalog] = await Promise.all([resolveMenu(params), catalog]);
  return (
    <>
      {/* <html lang> = idioma de la carta antes del primer pintado (lib/public-menu/document-lang.ts). */}
      <DocumentLang lang={lang} />
      <PublicMenu menu={menu} lang={lang} allergenCatalog={allergenCatalog} />
      {/* Contador de aperturas (specs/visitas): solo aquí, no en la vista previa del panel. */}
      <MenuVisitBeacon slug={menu.business.slug} />
    </>
  );
}
