import { LanguagesIcon, PaletteIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { DetailsSection } from "@/components/settings/details-section";
import { PublishSection } from "@/components/settings/publish-section";
import { SlugSection } from "@/components/settings/slug-section";
import { requireAdmin } from "@/lib/auth/session";
import { getSiteUrl } from "@/lib/env";

export const metadata: Metadata = { title: "Ajustes", robots: { index: false } };

export const instant = false;

/** Ajustes del local. Solo el administrador: el personal vuelve a `/panel`. */
export default async function SettingsPage() {
  const { business } = await requireAdmin("/panel/ajustes");

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Ajustes</h1>
        <p className="text-sm text-muted-foreground">Datos de tu local, dirección de la carta y publicación.</p>
      </div>
      {/* `key` por negocio: al cambiar de local se reinicia el estado de los formularios. */}
      <DetailsSection key={`datos-${business.id}`} business={business} />
      <SlugSection key={`slug-${business.id}`} businessId={business.id} currentSlug={business.slug} siteUrl={getSiteUrl()} />
      <p className="flex items-center gap-2 rounded-lg border px-4 py-3 text-sm text-muted-foreground">
        <PaletteIcon aria-hidden="true" className="size-4 shrink-0" />
        <span>
          Personaliza la plantilla, los colores, la tipografía y el logo de la carta en{" "}
          <Link href="/panel/diseno" className="rounded-sm font-medium text-foreground underline underline-offset-4 outline-none hover:text-primary focus-visible:ring-[3px] focus-visible:ring-ring">
            Diseño
          </Link>
          .
        </span>
      </p>
      <p className="flex items-center gap-2 rounded-lg border px-4 py-3 text-sm text-muted-foreground">
        <LanguagesIcon aria-hidden="true" className="size-4 shrink-0" />
        <span>
          Gestiona los idiomas de la carta en{" "}
          <Link
            href="/panel/idiomas"
            className="rounded-sm font-medium text-foreground underline underline-offset-4 outline-none hover:text-primary focus-visible:ring-[3px] focus-visible:ring-ring"
          >
            Idiomas
          </Link>
          .
        </span>
      </p>
      <PublishSection key={`publicacion-${business.id}`} businessId={business.id} isPublished={business.is_published} />
    </div>
  );
}
