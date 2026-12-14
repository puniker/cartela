"use client";

import type { QrRenderResult } from "@/lib/qr-design/render-svg";
import { cn } from "@/lib/utils";

/** Id de la descripción del diseño (`sr-only`, no live) que renderiza el editor una vez. */
export const QR_PREVIEW_DESC_ID = "qr-preview-desc";

/**
 * Imagen de la vista previa: el SVG de `renderQrSvg` en línea (necesario para que el logo, de
 * otro origen, se vea). Contenedor `role="img"` con nombre y descripción; el SVG, `aria-hidden`.
 * Los colores del QR son datos del local, no tokens: la bandeja `bg-muted` lo separa del fondo.
 *
 * - `fit="width"`: ocupa el ancho disponible con la proporción del SVG (columna y diálogo).
 * - `fit="box"`: se encaja en una caja de tamaño fijo (tira móvil de 96 px).
 */
export function QrPreviewImage({
  qr,
  businessName,
  fit = "width",
  className,
}: {
  qr: QrRenderResult;
  businessName: string;
  fit?: "width" | "box";
  className?: string;
}) {
  return (
    <div
      role="img"
      aria-label={`Vista previa del código QR de la carta de ${businessName}`}
      aria-describedby={QR_PREVIEW_DESC_ID}
      className={cn("flex items-center justify-center", className)}
      style={fit === "width" ? { aspectRatio: `${qr.width} / ${qr.height}` } : undefined}
    >
      <div
        aria-hidden="true"
        className="size-full [&>svg]:block [&>svg]:size-full"
        // SVG generado por `renderQrSvg` (texto escapado, sin ids ni scripts).
        dangerouslySetInnerHTML={{ __html: qr.svg }}
      />
    </div>
  );
}
