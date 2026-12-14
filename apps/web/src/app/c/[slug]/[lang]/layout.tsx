import type { Metadata } from "next";

import { UnpublishedMenu } from "@/components/public-menu/unpublished-menu";
import { getPublicMenu } from "@/lib/public-menu/data";
import { normalizeRouteSlug, unpublishedMenuLanguage } from "@/lib/public-menu/routing";
import type { PublicMenuUnpublishedBusiness } from "@/lib/public-menu/types";

import { UnpublishedMenuProvider } from "./_components/unpublished-slot";

/*
 * Layout de la carta pública. Solo actúa con la carta oculta (`unpublished`, plan §6.5): la página
 * responde 404 con `notFound()` (no indexable, como una dirección que no existe) y este layout,
 * que sí recibe `params`, prepara la pantalla «Carta no disponible» para el `not-found.tsx` del
 * segmento (ver `_components/unpublished-slot.tsx`). Con cualquier otro estado no añade nada.
 *
 * `getPublicMenu` es `'use cache'` y lo comparten layout, página, metadata y viewport: una sola
 * llamada a la API. Va etiquetado con `menu:<id>`, así que al volver a publicar desde Ajustes
 * (`revalidateMenu`) el 404 cacheado se invalida y la carta vuelve al momento.
 */

async function findUnpublished(
  params: LayoutProps<"/c/[slug]/[lang]">["params"],
): Promise<{ business: PublicMenuUnpublishedBusiness; lang: string } | null> {
  const { slug: rawSlug, lang } = await params;
  const slug = normalizeRouteSlug(rawSlug);
  // Slug mal formado (o el placeholder del build): 404 de la página, sin llamar a la API.
  if (!slug) return null;
  const result = await getPublicMenu(slug);
  return result.status === "unpublished" ? { business: result.business, lang } : null;
}

export async function generateMetadata({ params }: LayoutProps<"/c/[slug]/[lang]">): Promise<Metadata> {
  const unpublished = await findUnpublished(params);
  if (!unpublished) return {};
  // El 404 ya añade `noindex`; se declara también por si el estado cambiara de código.
  return { title: unpublished.business.name, robots: { index: false, follow: false } };
}

export default async function PublicMenuLayout({ children, params }: LayoutProps<"/c/[slug]/[lang]">) {
  const unpublished = await findUnpublished(params);
  if (!unpublished) return children;

  const { business, lang } = unpublished;
  return (
    <UnpublishedMenuProvider
      page={<UnpublishedMenu business={business} lang={unpublishedMenuLanguage(lang, business.defaultLanguage)} />}
    >
      {children}
    </UnpublishedMenuProvider>
  );
}
