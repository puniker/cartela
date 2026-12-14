import type { Metadata } from "next";

import { PageHeader } from "@/app/panel/_components/page-header";
import { DetailsSection } from "@/components/settings/details-section";
import { PublishSection } from "@/components/settings/publish-section";
import { SlugSection } from "@/components/settings/slug-section";
import { requireAdmin } from "@/lib/auth/session";
import { getSiteUrl } from "@/lib/env";

export const metadata: Metadata = { title: "Ajustes del local", robots: { index: false } };

export const instant = false;

/**
 * Ajustes del local (Pencil euAYZ): datos del local (logo, nombre y ubicación) y dirección de la
 * carta a la izquierda; publicación a la derecha (debajo en móvil y tablet). Solo el
 * administrador: el personal vuelve a `/panel`.
 */
export default async function SettingsPage() {
  const { business } = await requireAdmin("/panel/ajustes");

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Ajustes del local"
        description="Lo que aparece en la cabecera de tu carta y en los carteles del QR."
      />
      {/* `key` por negocio: al cambiar de local se reinicia el estado de los formularios. */}
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_400px] xl:gap-6">
        <div className="flex min-w-0 flex-col gap-5">
          <DetailsSection key={`datos-${business.id}`} business={business} />
          <SlugSection
            key={`slug-${business.id}`}
            businessId={business.id}
            currentSlug={business.slug}
            siteUrl={getSiteUrl()}
          />
        </div>
        <PublishSection key={`publicacion-${business.id}`} businessId={business.id} isPublished={business.is_published} />
      </div>
    </div>
  );
}
