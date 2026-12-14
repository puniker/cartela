"use client";

import { ArrowLeftIcon, CheckIcon, EyeIcon } from "lucide-react";
import { useRef, useState, type ReactNode, type Ref } from "react";

import { ComingSoonBadge } from "@/components/common/coming-soon-badge";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";

/** Mirando una plantilla «Próximamente»: la barra lo dice y ofrece volver (D6). */
export type ComingSoonBarState = {
  /** «Estás viendo Pizarra. Aún no se puede aplicar: …» (`comingSoonBarText`). */
  text: string;
  /** Nombre de la plantilla del borrador, a la que se vuelve. */
  backName: string;
  /** Nombre de la que se está mirando. */
  viewingName: string;
  onBack: () => void;
};

/**
 * Barra «Publicar diseño» de Diseño (Pencil S1V8xA y o5u4c), fija al pie del contenido:
 * - con cambios: punto amarillo, «Has cambiado… Tus clientes aún ven el diseño anterior.»,
 *   «Descartar» y «Publicar diseño»;
 * - sin cambios: punto verde y «Publicar diseño» desactivado;
 * - mirando una plantilla «Próximamente» (`comingSoon`): punto azul, «Estás viendo…»,
 *   «Volver a Mantel», insignia y «Usar Pizarra» desactivado.
 *
 * En móvil y tablet abre la vista previa en una hoja inferior (`preview`); en `lg` la vista previa
 * ya está en la columna lateral. `data-mobile-action-bar`: sustituye a la barra de pestañas.
 *
 * Hoja de vista previa: al abrirse, el foco va al título (Radix enfocaría el iframe, y el teclado
 * dentro del iframe no llega al panel); se cierra con Escape también con el foco en la carta
 * (`preview` recibe `close`) y se cierra sola al pasar a `lg` (`desktop`).
 */
export function DesignSaveBar({
  summary,
  pending,
  onSave,
  onDiscard,
  comingSoon,
  preview,
  previewTitle,
  desktop,
  statusRef,
}: {
  /** Qué ha cambiado (`changeSummary`), o `null` sin cambios. */
  summary: string | null;
  pending: boolean;
  onSave: () => void;
  onDiscard: () => void;
  comingSoon: ComingSoonBarState | null;
  /** Contenido de la hoja de vista previa (móvil y tablet); `close` la cierra. */
  preview: (close: () => void) => ReactNode;
  /** Título de la hoja («Vista previa en vivo» o «Vista previa: Pizarra»). */
  previewTitle: string;
  /** Desde `lg`: la vista previa está en la columna lateral y la hoja se cierra. */
  desktop: boolean;
  /** Texto de estado: recibe el foco cuando desaparece el botón pulsado. */
  statusRef?: Ref<HTMLParagraphElement>;
}) {
  const [previewOpen, setPreviewOpen] = useState(false);
  const titleRef = useRef<HTMLHeadingElement>(null);
  // Al pasar a `lg` se cierra (nunca dos iframes: el de la hoja y el de la columna lateral).
  if (previewOpen && desktop) setPreviewOpen(false);

  const dirty = summary !== null;
  const status = comingSoon ? comingSoon.text : (summary ?? "Tus clientes ya ven este diseño.");
  const dot = comingSoon ? "bg-primary" : dirty ? "bg-brand-accent" : "bg-success";

  const previewSheet = (
    <Sheet open={previewOpen} onOpenChange={setPreviewOpen}>
      <SheetTrigger asChild>
        <Button type="button" variant="secondary" className="px-3 lg:hidden">
          <EyeIcon aria-hidden="true" />
          Vista previa
        </Button>
      </SheetTrigger>
      <SheetContent
        side="bottom"
        className="max-h-[90svh] gap-0 overflow-y-auto rounded-t-lg"
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          titleRef.current?.focus();
        }}
      >
        <SheetHeader>
          <SheetTitle ref={titleRef} tabIndex={-1} className="self-start rounded-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring">
            {previewTitle}
          </SheetTitle>
          <SheetDescription>
            {comingSoon ? "Esta plantilla aún no está disponible." : "Así se verá tu carta con los cambios sin publicar."}
          </SheetDescription>
        </SheetHeader>
        <div className="px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">{preview(() => setPreviewOpen(false))}</div>
      </SheetContent>
    </Sheet>
  );

  return (
    <div
      data-mobile-action-bar=""
      className="sticky bottom-0 z-10 -mx-4 mt-6 border-t bg-card px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:mx-0 md:rounded-t-[18px] md:border-x md:px-6 md:py-4"
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <span aria-hidden="true" className={cn("mt-1.5 size-2.5 shrink-0 rounded-full", dot)} />
          <p
            ref={statusRef}
            tabIndex={-1}
            aria-live="polite"
            className="min-w-0 flex-1 rounded-sm text-[15px] font-semibold text-pretty outline-none"
          >
            {status}
          </p>
          {!comingSoon && dirty ? (
            // Móvil y tablet: «Descartar» junto al texto, para que los dos botones grandes quepan en una fila.
            <Button type="button" variant="ghost" size="xs" onClick={onDiscard} disabled={pending} className="-my-2 lg:hidden">
              Descartar
            </Button>
          ) : null}
        </div>

        {comingSoon ? (
          <div className="grid grid-cols-2 gap-2 lg:flex lg:items-center">
            <Button type="button" variant="secondary" className="px-3 lg:px-5" onClick={comingSoon.onBack}>
              <ArrowLeftIcon aria-hidden="true" />
              Volver a {comingSoon.backName}
            </Button>
            {previewSheet}
            <div className="col-span-2 flex items-center justify-end gap-2 lg:col-span-1">
              <ComingSoonBadge reason="membership" />
              <Button type="button" disabled className="flex-1 lg:flex-none">
                Usar {comingSoon.viewingName}
              </Button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2 lg:flex lg:items-center">
            {dirty ? (
              <Button type="button" variant="secondary" onClick={onDiscard} disabled={pending} className="hidden lg:inline-flex">
                Descartar
              </Button>
            ) : null}
            {previewSheet}
            <Button
              type="button"
              className="px-3 lg:px-5"
              disabled={!dirty}
              aria-busy={pending || undefined}
              onClick={() => {
                if (!pending) onSave();
              }}
            >
              {pending ? (
                <Spinner aria-hidden="true" role={undefined} aria-label={undefined} />
              ) : (
                <CheckIcon aria-hidden="true" />
              )}
              {pending ? "Publicando…" : "Publicar diseño"}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
