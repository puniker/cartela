"use client";

import type { QrDesign } from "@cartela/shared/qr";
import { CheckIcon, DownloadIcon, PrinterIcon } from "lucide-react";
import { useMemo, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { qrDownloadHref } from "@/lib/qr-design/download";
import { QR_POSTER_TEMPLATES, renderPosterSvg, type QrPosterId } from "@/lib/qr-design/posters";
import type { QrLogoSource } from "@/lib/qr-design/render-svg";
import { cn } from "@/lib/utils";

import { QrDownloadLink, QrUnsavedAlert, type QrDownloadGate } from "./qr-downloads";

const DEFAULT_POSTER: QrPosterId = "cartel-a4";

/**
 * Card «Plantillas para imprimir» (ux §6): galería de miniaturas (radios) con el diseño EN
 * EDICIÓN y descarga en PDF de la elegida (que usa el diseño GUARDADO; con cambios sin guardar
 * la descarga se bloquea). La hoja de las miniaturas es siempre blanca: es papel (la pinta
 * `posters.ts`).
 *
 * `design` llega ya diferido (`useDeferredValue` en el editor) para que arrastrar el slider o
 * el selector de color no recalcule las cinco miniaturas a cada paso.
 */
export function QrPosterGallery({
  url,
  shortUrl,
  businessName,
  design,
  logo,
  gate,
}: {
  url: string;
  shortUrl: string;
  businessName: string;
  design: QrDesign;
  logo: QrLogoSource;
  gate: QrDownloadGate;
}) {
  const [selected, setSelected] = useState<QrPosterId>(DEFAULT_POSTER);
  const template = QR_POSTER_TEMPLATES.find((t) => t.id === selected) ?? QR_POSTER_TEMPLATES[0]!;

  const thumbnails = useMemo(() => {
    const content = { url, design, logo, businessName, shortUrl };
    return new Map(QR_POSTER_TEMPLATES.map((t) => [t.id, renderPosterSvg(t.id, content).svg]));
  }, [url, design, logo, businessName, shortUrl]);

  return (
    <Card role="region" aria-labelledby="qr-plantillas">
      <CardHeader>
        <CardTitle>
          <h2 id="qr-plantillas">Plantillas para imprimir</h2>
        </CardTitle>
        <CardDescription>PDF listos para imprimir con tu logo, el nombre del local y tu QR.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <p id="qr-plantilla-titulo" className="text-sm font-medium">
          Elige una plantilla
        </p>
        <RadioGroup
          value={selected}
          onValueChange={(value) => {
            const next = QR_POSTER_TEMPLATES.find((t) => t.id === value);
            if (next) setSelected(next.id);
          }}
          aria-labelledby="qr-plantilla-titulo"
          className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5"
        >
          {QR_POSTER_TEMPLATES.map((t) => {
            const id = `qr-plantilla-${t.id}`;
            const isSelected = t.id === selected;
            return (
              <Label
                key={t.id}
                htmlFor={id}
                className={cn(
                  "flex cursor-pointer flex-col items-stretch gap-2 rounded-lg border border-input p-2 font-normal hover:bg-accent/50",
                  isSelected && "border-primary bg-accent",
                )}
              >
                <span className="relative flex aspect-[3/4] items-center justify-center rounded-md bg-muted p-2">
                  <span
                    aria-hidden="true"
                    className="size-full [&>svg]:block [&>svg]:size-full [&>svg]:drop-shadow-sm"
                    // SVG de `renderPosterSvg` (texto escapado, sin ids ni scripts).
                    dangerouslySetInnerHTML={{ __html: thumbnails.get(t.id) ?? "" }}
                  />
                  {isSelected ? (
                    <Badge className="absolute top-1.5 left-1.5">
                      <CheckIcon aria-hidden="true" />
                      Elegida
                    </Badge>
                  ) : null}
                </span>
                <span className="flex items-start gap-2 px-1 pb-1">
                  <RadioGroupItem id={id} value={t.id} className="mt-0.5" />
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="text-sm font-medium">{t.name}</span>
                    <span className="text-sm text-muted-foreground">{t.description}</span>
                  </span>
                </span>
              </Label>
            );
          })}
        </RadioGroup>

        <p className="flex items-start gap-2 text-sm text-muted-foreground">
          <PrinterIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <span>{template.tip}</span>
        </p>
        {gate.locked ? <QrUnsavedAlert gate={gate} reasonId="qr-guardar-motivo-plantillas" /> : null}
        <QrDownloadLink href={qrDownloadHref("pdf", template.id)} locked={gate.locked} className="sm:self-start">
          <DownloadIcon aria-hidden="true" />
          Descargar {template.name} (PDF)
        </QrDownloadLink>
      </CardContent>
    </Card>
  );
}
