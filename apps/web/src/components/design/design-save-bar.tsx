"use client";

import { EyeIcon } from "lucide-react";
import type { ReactNode, Ref } from "react";

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Spinner } from "@/components/ui/spinner";

/**
 * Barra de guardado de Diseño (specs/diseno-carta/spec.md §9.8), sticky al final de la columna
 * del editor. En móvil abre la vista previa en una hoja inferior (`preview`); en `lg` la vista
 * previa ya está en la columna lateral. `data-mobile-action-bar`: los toasts se apilan encima.
 */
export function DesignSaveBar({
  dirty,
  pending,
  onSave,
  onDiscard,
  preview,
  statusRef,
}: {
  dirty: boolean;
  pending: boolean;
  onSave: () => void;
  onDiscard: () => void;
  /** Contenido de la hoja de vista previa (móvil y tablet). */
  preview: ReactNode;
  /** Texto de estado: recibe el foco cuando desaparece el botón pulsado (guardar o descartar). */
  statusRef?: Ref<HTMLParagraphElement>;
}) {
  return (
    <div
      data-mobile-action-bar=""
      className="sticky bottom-0 z-10 -mx-4 border-t bg-background/95 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur md:mx-0 md:rounded-lg md:border"
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="flex min-h-11 items-center justify-between gap-3 lg:min-h-0 lg:flex-1">
          <p ref={statusRef} tabIndex={-1} aria-live="polite" className="rounded-sm text-sm outline-none">
            {dirty ? "Tienes cambios sin guardar." : "Todo guardado."}
          </p>
          {dirty ? (
            <Button type="button" variant="ghost" onClick={onDiscard} disabled={pending}>
              Descartar cambios
            </Button>
          ) : null}
        </div>
        <div className="flex gap-2">
          <Sheet>
            <SheetTrigger asChild>
              <Button type="button" variant="outline" className="flex-1 lg:hidden">
                <EyeIcon aria-hidden="true" />
                Vista previa
              </Button>
            </SheetTrigger>
            <SheetContent side="bottom" className="max-h-[85svh] gap-0 overflow-y-auto rounded-t-xl">
              <SheetHeader>
                <SheetTitle>Vista previa</SheetTitle>
                <SheetDescription>Así se verá tu carta con los cambios sin guardar.</SheetDescription>
              </SheetHeader>
              <div className="px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">{preview}</div>
            </SheetContent>
          </Sheet>
          <Button
            type="button"
            className="flex-1 lg:flex-none"
            disabled={!dirty}
            aria-busy={pending || undefined}
            onClick={() => {
              if (!pending) onSave();
            }}
          >
            {pending ? <Spinner aria-hidden="true" role={undefined} aria-label={undefined} /> : null}
            {pending ? "Guardando…" : "Guardar diseño"}
          </Button>
        </div>
      </div>
    </div>
  );
}
