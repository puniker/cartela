"use client";

import { DownloadIcon, InfoIcon } from "lucide-react";
import type { ReactNode } from "react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { QR_PNG_SIZE, qrDownloadHref } from "@/lib/qr-design/download";
import type { QrSaveBlockReason } from "@/lib/qr-design/editor-state";
import { cn } from "@/lib/utils";

import { QrDiscardButton, QrSaveButton, QrSaveReason } from "./qr-save-controls";

/** Lo que necesitan las descargas para saber si están bloqueadas y desbloquearlas. */
export type QrDownloadGate = {
  /** Hay cambios sin guardar o se está guardando: las descargas usarían otro diseño. */
  locked: boolean;
  dirty: boolean;
  saving: boolean;
  saveReason: QrSaveBlockReason | null;
  onSave: () => void;
  onDiscard: () => void;
};

/**
 * Aviso de cambios sin guardar encima de los botones de descarga (ux §5.2). Sin rol live: se
 * edita en otra parte y no debe anunciarse a cada cambio.
 */
export function QrUnsavedAlert({ gate, reasonId }: { gate: QrDownloadGate; reasonId: string }) {
  return (
    <Alert role={undefined}>
      <InfoIcon aria-hidden="true" />
      <AlertTitle className="line-clamp-none">Guarda el diseño para descargarlo</AlertTitle>
      <AlertDescription className="text-card-foreground">
        <p>Las descargas y las plantillas usan el último diseño guardado y tienes cambios sin guardar.</p>
        <div className="mt-2 flex w-full flex-col gap-2 sm:flex-row sm:flex-wrap">
          <QrSaveButton reason={gate.saveReason} reasonId={reasonId} onSave={gate.onSave} />
          <QrDiscardButton dirty={gate.dirty} saving={gate.saving} onDiscard={gate.onDiscard} />
        </div>
        <QrSaveReason id={reasonId} reason={gate.saveReason} />
      </AlertDescription>
    </Alert>
  );
}

/**
 * Enlace de descarga (`<a download>` nativo) o, si las descargas están bloqueadas, un botón
 * deshabilitado con el mismo aspecto (un `<a>` no se puede deshabilitar).
 */
export function QrDownloadLink({
  href,
  locked,
  variant = "default",
  className,
  children,
}: {
  href: string;
  locked: boolean;
  variant?: "default" | "outline" | "ghost";
  className?: string;
  children: ReactNode;
}) {
  if (locked) {
    return (
      <Button type="button" variant={variant} disabled className={className}>
        {children}
      </Button>
    );
  }
  return (
    <a href={href} download className={cn(buttonVariants({ variant }), className)}>
      {children}
    </a>
  );
}

/** Tarjeta «Descargar el QR» (Pencil Dl3YS; `plantilla=solo-qr`): PNG y SVG con el diseño guardado. */
export function QrDownloads({ gate, className }: { gate: QrDownloadGate; className?: string }) {
  return (
    <section aria-labelledby="qr-descargas" className={cn("flex flex-col gap-4 rounded-lg border bg-card p-5 sm:p-6", className)}>
      <div className="flex flex-col gap-1">
        <h2 id="qr-descargas" className="font-display text-xl leading-tight font-bold">
          Descargar el QR
        </h2>
        <p className="text-sm text-muted-foreground">Para tu web, redes o la imprenta.</p>
      </div>
      {gate.locked ? <QrUnsavedAlert gate={gate} reasonId="qr-guardar-motivo-descargas" /> : null}
      <div className="grid grid-cols-2 gap-3">
        <QrDownloadLink href={qrDownloadHref("png")} locked={gate.locked} variant="outline">
          <DownloadIcon aria-hidden="true" />
          PNG<span className="sr-only"> (imagen de {QR_PNG_SIZE} px)</span>
        </QrDownloadLink>
        <QrDownloadLink href={qrDownloadHref("svg")} locked={gate.locked} variant="outline">
          <DownloadIcon aria-hidden="true" />
          SVG<span className="sr-only"> (vectorial)</span>
        </QrDownloadLink>
      </div>
      <p className="text-[13px] text-muted-foreground">
        PNG de {QR_PNG_SIZE} px. SVG para ampliar sin perder calidad. Antes de imprimir muchas copias, prueba el QR con un
        par de móviles.
      </p>
    </section>
  );
}
