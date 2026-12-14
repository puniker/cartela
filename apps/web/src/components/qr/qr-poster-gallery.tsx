"use client";

import type { QrDesign } from "@cartela/shared/qr";
import { DownloadIcon, PrinterIcon } from "lucide-react";
import { useMemo } from "react";

import { QR_POSTER_SIZE_LABELS } from "@/lib/qr-design/controls";
import { qrDownloadHref } from "@/lib/qr-design/download";
import { QR_POSTER_TEMPLATES, renderPosterSvg } from "@/lib/qr-design/posters";
import type { QrLogoSource } from "@/lib/qr-design/render-svg";
import { cn } from "@/lib/utils";

import { QrDownloadLink, QrUnsavedAlert, type QrDownloadGate } from "./qr-downloads";

/** Alto de la bandeja de miniaturas (px): cada cartel se encaja con su proporción real. */
const TRAY_HEIGHT = 120;

/**
 * Tarjeta «Carteles para imprimir» (Pencil Dl3YS): los cinco carteles con su miniatura (diseño EN
 * EDICIÓN), su tamaño y un enlace «PDF» (diseño GUARDADO: con cambios sin guardar, las descargas
 * se bloquean). La hoja de las miniaturas es siempre blanca: es papel (la pinta `posters.ts`).
 *
 * `design` llega ya diferido (`useDeferredValue` en el editor) para que cambiar el color no
 * recalcule las cinco miniaturas a cada paso.
 */
export function QrPosterGallery({
  url,
  shortUrl,
  businessName,
  design,
  logo,
  gate,
  className,
}: {
  url: string;
  shortUrl: string;
  businessName: string;
  design: QrDesign;
  logo: QrLogoSource;
  gate: QrDownloadGate;
  className?: string;
}) {
  const thumbnails = useMemo(() => {
    const content = { url, design, logo, businessName, shortUrl };
    return new Map(QR_POSTER_TEMPLATES.map((t) => [t.id, renderPosterSvg(t.id, content).svg]));
  }, [url, design, logo, businessName, shortUrl]);

  return (
    <section aria-labelledby="qr-plantillas" className={cn("flex flex-col gap-4 rounded-lg border bg-card p-5 sm:p-6", className)}>
      <div className="flex flex-col gap-1">
        <h2 id="qr-plantillas" className="font-display text-xl leading-tight font-bold">
          Carteles para imprimir
        </h2>
        <p className="text-sm text-muted-foreground">PDF listo para imprimir en casa o en la imprenta, con tu nombre y tu QR.</p>
      </div>
      {gate.locked ? <QrUnsavedAlert gate={gate} reasonId="qr-guardar-motivo-plantillas" /> : null}
      <ul className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 xl:grid-cols-5">
        {QR_POSTER_TEMPLATES.map((t) => {
          // Encaja el cartel en la bandeja con su proporción (apaisado → más ancho que alto).
          const scale = Math.min(TRAY_HEIGHT / t.heightMm, 120 / t.widthMm);
          return (
            <li key={t.id} className="flex flex-col items-center gap-1 text-center">
              <div className="flex w-full items-end justify-center" style={{ height: TRAY_HEIGHT }}>
                <span
                  aria-hidden="true"
                  className="block rounded-xs border shadow-sm [&>svg]:block [&>svg]:size-full"
                  style={{ width: t.widthMm * scale, height: t.heightMm * scale }}
                  // SVG de `renderPosterSvg` (texto escapado, sin ids ni scripts).
                  dangerouslySetInnerHTML={{ __html: thumbnails.get(t.id) ?? "" }}
                />
              </div>
              <p className="mt-2 text-[13px] font-bold">{t.name}</p>
              <p className="text-xs text-muted-foreground">{QR_POSTER_SIZE_LABELS[t.id]}</p>
              <QrDownloadLink
                href={qrDownloadHref("pdf", t.id)}
                locked={gate.locked}
                variant="ghost"
                className="h-11 px-3 md:h-10"
              >
                <DownloadIcon aria-hidden="true" />
                PDF<span className="sr-only"> de {t.name}: {t.description}</span>
              </QrDownloadLink>
            </li>
          );
        })}
      </ul>
      <p className="flex items-start gap-2 text-[13px] text-muted-foreground">
        <PrinterIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        <span>Imprime a tamaño real (100 %), sin «Ajustar a la página». Las pegatinas, en papel adhesivo A4.</span>
      </p>
    </section>
  );
}
