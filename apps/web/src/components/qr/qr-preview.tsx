"use client";

import type { QrLegibility } from "@cartela/shared/qr";
import { Maximize2Icon } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { QR_ISSUE_TITLES, qrIssueDescription } from "@/lib/qr-design/editor-state";
import type { QrRenderResult } from "@/lib/qr-design/render-svg";
import { cn } from "@/lib/utils";

import { QrLegibilityBadge } from "./qr-legibility";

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

/** Lista completa de avisos (título + texto, sin enlaces) para el diálogo «Ampliar». */
function IssueSummary({ legibility, iconSize, isAdmin }: { legibility: QrLegibility; iconSize: number; isAdmin: boolean }) {
  if (legibility.issues.length === 0) return null;
  return (
    <ul className="flex flex-col gap-3 text-sm">
      {legibility.issues.map((issue) => (
        <li key={issue.code} className="flex flex-col gap-0.5">
          <span className={cn("font-medium", issue.severity === "error" ? "text-destructive" : "text-warning")}>
            {QR_ISSUE_TITLES[issue.code]}
          </span>
          <span className="text-muted-foreground">
            {qrIssueDescription(issue.code, { contrast: legibility.contrast, iconSize, isAdmin })}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Botón «Ampliar» de la tira móvil + diálogo con el QR a ancho completo y los avisos. */
export function QrPreviewDialog({
  qr,
  businessName,
  legibility,
  iconSize,
  isAdmin,
}: {
  qr: QrRenderResult;
  businessName: string;
  legibility: QrLegibility;
  iconSize: number;
  isAdmin: boolean;
}) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" size="sm" className="self-start">
          <Maximize2Icon aria-hidden="true" />
          Ampliar<span className="sr-only"> vista previa</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Vista previa del QR</DialogTitle>
          <DialogDescription>Así queda con los cambios que has hecho, aunque aún no los hayas guardado.</DialogDescription>
        </DialogHeader>
        <div className="mx-auto w-full max-w-sm rounded-lg border bg-muted p-3">
          <QrPreviewImage qr={qr} businessName={businessName} className="w-full" />
        </div>
        <QrLegibilityBadge legibility={legibility} />
        <IssueSummary legibility={legibility} iconSize={iconSize} isAdmin={isAdmin} />
        <DialogFooter showCloseButton />
      </DialogContent>
    </Dialog>
  );
}
