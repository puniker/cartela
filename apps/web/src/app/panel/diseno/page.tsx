import type { Metadata } from "next";

import { PageHeader } from "@/app/panel/_components/page-header";
import { DesignEditor } from "@/components/design/design-editor";
import { requireAdmin } from "@/lib/auth/session";
import { getTemplateOptions } from "@/lib/settings/templates";

export const metadata: Metadata = { title: "Diseño de la carta", robots: { index: false } };

export const instant = false;

/**
 * Diseño de la carta pública: plantilla, color del local, acento, fondo y letra de los títulos,
 * con vista previa en vivo (Pencil S1V8xA; spec rediseno-v4 D5–D7). Solo el administrador: el
 * personal vuelve a `/panel`.
 */
export default async function DesignPage() {
  const { business } = await requireAdmin("/panel/diseno");
  const templates = await getTemplateOptions();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Diseño de la carta"
        description="Elige cómo la ven tus clientes. Los cambios no se publican hasta que pulses «Publicar diseño»."
      />
      {/* `key` por negocio: al cambiar de local se reinicia el borrador. */}
      <DesignEditor key={`diseno-${business.id}`} business={business} templates={templates} />
    </div>
  );
}
