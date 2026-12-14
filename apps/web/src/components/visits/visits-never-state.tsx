import { InfoIcon, PrinterIcon, Share2Icon, SparklesIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { CopyButton } from "@/components/common/copy-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

/*
 * Visitas sin ninguna apertura todavía (diseño jEmgK): el QR del local, «Carta creada hace N
 * días», qué hacer para que lleguen (imprimir carteles, compartir el enlace) y, debajo, un
 * esqueleto discontinuo de cómo se verá la página.
 */

function Step({ icon, text, action }: { icon: ReactNode; text: string; action: ReactNode }) {
  return (
    <li className="flex flex-col gap-3 rounded-md bg-background p-3 sm:flex-row sm:items-center sm:gap-4 sm:pl-4">
      <span className="flex min-w-0 flex-1 items-center gap-3 text-[15px] font-semibold">
        <span aria-hidden="true" className="text-primary [&>svg]:size-5">
          {icon}
        </span>
        {text}
      </span>
      {action}
    </li>
  );
}

export function VisitsNeverState({
  qr,
  createdAgo,
  publicUrl,
}: {
  /** QR del local (con su diseño). */
  qr: ReactNode;
  /** «Carta creada hace 2 días». */
  createdAgo: string;
  publicUrl: string;
}) {
  return (
    <>
      <section
        aria-labelledby="visitas-vacio"
        className="flex flex-col items-center gap-6 rounded-lg border bg-card p-5 md:p-8 lg:flex-row lg:items-center lg:gap-12 xl:px-10 xl:py-12"
      >
        <div className="w-40 shrink-0 rounded-[22px] border bg-card p-4 shadow-toast md:w-52 xl:w-60 xl:p-5">{qr}</div>
        <div className="flex min-w-0 max-w-[560px] flex-1 flex-col gap-4">
          <Badge variant="info" className="self-start">
            <SparklesIcon aria-hidden="true" />
            {createdAgo}
          </Badge>
          <h2 id="visitas-vacio" className="font-display text-2xl leading-tight font-bold text-balance md:text-[30px]">
            Todavía nadie ha abierto tu carta
          </h2>
          <p className="text-base leading-relaxed text-pretty text-muted-foreground">
            Las visitas aparecen aquí en cuanto un cliente escanea el QR o abre el enlace. Lo que más ayuda es tener el QR en
            todas las mesas y en la barra.
          </p>
          <ul className="flex flex-col gap-3">
            <Step
              icon={<PrinterIcon />}
              text="Imprime los carteles del QR y ponlos en las mesas"
              action={
                <Button asChild className="shrink-0">
                  <Link href="/panel/qr">
                    <PrinterIcon aria-hidden="true" />
                    Imprimir carteles
                  </Link>
                </Button>
              }
            />
            <Step
              icon={<Share2Icon />}
              text="Pon el enlace en Google Maps, Instagram y WhatsApp"
              action={<CopyButton value={publicUrl} label="Copiar enlace" copiedLabel="Enlace copiado" className="shrink-0" />}
            />
          </ul>
          <p className="flex items-center gap-2 text-[13px] text-muted-foreground">
            <InfoIcon aria-hidden="true" className="size-4 shrink-0" />
            Las vistas previas que haces desde el panel no cuentan como visitas.
          </p>
        </div>
      </section>

      <VisitsSkeleton />
    </>
  );
}

/** Bocetos de las barras del esqueleto (alturas en %, fijas: no son datos). */
const SKETCH = [18, 28, 26, 34, 58, 72, 40, 30, 22, 26, 38, 62, 74, 44, 30, 26, 32, 56, 70, 46, 28, 24, 30, 48, 66, 72, 46];

function VisitsSkeleton() {
  return (
    <section
      aria-labelledby="visitas-esqueleto"
      className="flex flex-col gap-4 rounded-lg border-[1.5px] border-dashed border-border-strong/60 p-4 md:p-6"
    >
      <h2 id="visitas-esqueleto" className="text-[15px] font-semibold text-muted-foreground">
        Así se verá cuando lleguen las visitas
      </h2>
      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {["Visitas", "Media al día", "Con el móvil en otro idioma", "Desde el QR"].map((label) => (
          <li key={label} className="flex flex-col gap-4 rounded-[16px] bg-muted p-4">
            <span className="text-sm font-semibold text-muted-foreground">{label}</span>
            <span aria-hidden="true" className="h-1 w-5 rounded-full bg-border-strong/50" />
          </li>
        ))}
      </ul>
      <div aria-hidden="true" className="flex h-24 items-end gap-1.5 md:h-28 md:gap-3">
        {SKETCH.map((height, i) => (
          <span key={i} className="flex-1 rounded-t-sm bg-muted" style={{ height: `${height}%` }} />
        ))}
      </div>
    </section>
  );
}
