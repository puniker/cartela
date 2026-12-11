import type { Metadata } from "next";

import { DesignEditor } from "@/components/design/design-editor";
import { requireAdmin } from "@/lib/auth/session";
import { getTemplateOptions } from "@/lib/settings/templates";

export const metadata: Metadata = { title: "Diseño", robots: { index: false } };

export const instant = false;

/**
 * Diseño de la carta pública: plantilla, colores, tipografía y logo, con vista previa en vivo
 * (specs/diseno-carta/spec.md §9). Solo el administrador: el personal vuelve a `/panel`.
 */
export default async function DesignPage() {
  const { business } = await requireAdmin("/panel/diseno");
  const templates = await getTemplateOptions();

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Diseño</h1>
        <p className="text-sm text-muted-foreground">
          Elige cómo se ve tu carta: plantilla, colores, tipografía y logo. Revisa el resultado en la vista previa y
          guarda cuando te guste.
        </p>
      </div>
      {/* `key` por negocio: al cambiar de local se reinicia el borrador. */}
      <DesignEditor key={`diseno-${business.id}`} business={business} templates={templates} />
    </div>
  );
}
