"use client";

import { DownloadIcon, InfoIcon } from "lucide-react";
import type { ReactNode } from "react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
  variant?: "default" | "outline";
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

/** Card «Descargar el QR» (`plantilla=solo-qr`, ux §5). */
export function QrDownloads({ gate }: { gate: QrDownloadGate }) {
  return (
    <Card role="region" aria-labelledby="qr-descargas">
      <CardHeader>
        <CardTitle>
          <h2 id="qr-descargas">Descargar el QR</h2>
        </CardTitle>
        <CardDescription>Solo el código, con tu diseño guardado. Para documentos, imprenta o tu diseñador.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {gate.locked ? <QrUnsavedAlert gate={gate} reasonId="qr-guardar-motivo-descargas" /> : null}
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          <QrDownloadLink href={qrDownloadHref("png")} locked={gate.locked}>
            <DownloadIcon aria-hidden="true" />
            Descargar PNG
            <span className="font-normal opacity-80">({QR_PNG_SIZE} px)</span>
          </QrDownloadLink>
          <QrDownloadLink href={qrDownloadHref("svg")} locked={gate.locked} variant="outline">
            <DownloadIcon aria-hidden="true" />
            Descargar SVG
            <span className="font-normal text-muted-foreground">(vectorial)</span>
          </QrDownloadLink>
          <QrDownloadLink href={qrDownloadHref("pdf")} locked={gate.locked} variant="outline">
            <DownloadIcon aria-hidden="true" />
            Descargar PDF
            <span className="font-normal text-muted-foreground">(10 cm de ancho)</span>
          </QrDownloadLink>
        </div>
        <p className="text-sm text-muted-foreground">
          PNG: imagen de {QR_PNG_SIZE} px de ancho para documentos, mensajes o redes. SVG y PDF: vectoriales, para
          imprenta; se amplían sin perder calidad. Antes de imprimir muchas copias, prueba el QR con un par de móviles.
        </p>
      </CardContent>
    </Card>
  );
}
