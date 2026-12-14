import "server-only";

import { DEFAULT_QR_DESIGN, type QrDesign } from "@cartela/shared/qr";
import type { BusinessSummary } from "@cartela/shared/schemas";
import { unstable_rethrow } from "next/navigation";

import { getLogoUrl } from "@/lib/api/files";
import { isApiError } from "@/lib/api/server";
import { getQrDesign } from "@/lib/qr-design/api";
import { renderQrSvg, type QrRenderResult } from "@/lib/qr-design/render-svg";
import { cn } from "@/lib/utils";

/*
 * QR del resumen del panel con el diseño guardado en /panel/qr. Si no se puede cargar el
 * diseño, se pinta con `DEFAULT_QR_DESIGN` (negro sobre blanco, con el símbolo de Cartela y sin título) y se
 * registra el error: el resumen no se rompe por el QR.
 */

type PanelQrBusiness = Pick<BusinessSummary, "id" | "name" | "logo_path">;

export function panelQrLabel(businessName: string): string {
  return `Código QR que abre la carta de ${businessName}`;
}

/** SVG del QR del local para la tarjeta «Tu carta pública». */
export async function loadPanelQr(business: PanelQrBusiness, url: string): Promise<QrRenderResult> {
  let design: QrDesign = DEFAULT_QR_DESIGN;
  try {
    design = (await getQrDesign(business.id)).design;
  } catch (error) {
    unstable_rethrow(error);
    console.error("[panel] no se ha podido cargar el diseño del QR:", isApiError(error) ? error.code : "error");
  }
  const logoUrl = getLogoUrl(business.logo_path);
  return renderQrSvg({
    url,
    design,
    logo: logoUrl ? { href: logoUrl } : null,
    label: panelQrLabel(business.name),
  });
}

/**
 * El SVG va en línea (no en `<img>` con `data:`): un `<img>` no carga el logo, que viene de
 * otro origen. Ancho fijo de 144 px y alto según la proporción del diseño (con título es más
 * alto que ancho); el SVG conserva su proporción. El fondo lo pone el diseño.
 */
export function PanelQrImage({ qr, businessName, className }: { qr: QrRenderResult; businessName: string; className?: string }) {
  return (
    <div
      role="img"
      aria-label={panelQrLabel(businessName)}
      className={cn("w-36 shrink-0 overflow-hidden rounded-lg border", className)}
      style={{ aspectRatio: `${qr.width} / ${qr.height}` }}
    >
      <div
        aria-hidden="true"
        className="size-full [&>svg]:block [&>svg]:size-full"
        // SVG generado por `renderQrSvg` (texto escapado, colores validados, sin ids ni scripts).
        dangerouslySetInnerHTML={{ __html: qr.svg }}
      />
    </div>
  );
}
