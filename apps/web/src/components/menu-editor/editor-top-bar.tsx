"use client";

import { ChevronLeftIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";

import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Cabecera de las pantallas de edición: "Volver" (con confirmación si hay cambios sin
 * guardar), título y descripción. Avisa también al cerrar o recargar la pestaña con cambios pendientes.
 */
export function EditorTopBar({
  title,
  description,
  dirty,
  backHref = "/panel/carta",
}: {
  title: string;
  description?: ReactNode;
  dirty: boolean;
  backHref?: string;
}) {
  const router = useRouter();

  useEffect(() => {
    if (!dirty) return;
    function onBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
    }
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  const backLabel = (
    <>
      <ChevronLeftIcon aria-hidden="true" />
      Volver<span className="sr-only"> a la carta</span>
    </>
  );

  return (
    <div className="flex flex-col items-start gap-2">
      {dirty ? (
        <ConfirmDialog
          triggerVariant="ghost"
          triggerClassName="-ml-3 text-muted-foreground"
          triggerLabel={backLabel}
          title="¿Salir sin guardar?"
          description="Perderás los cambios que no has guardado."
          confirmLabel="Salir sin guardar"
          cancelLabel="Seguir editando"
          onConfirm={() => router.push(backHref)}
        />
      ) : (
        <Button asChild variant="ghost" className="-ml-3 text-muted-foreground">
          <Link href={backHref}>{backLabel}</Link>
        </Button>
      )}
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
      </div>
    </div>
  );
}

/**
 * Las barras de acción fijas del editor van pegadas al borde inferior en móvil (el panel ya no tiene
 * navegación inferior: usa el Sidebar de shadcn, con Sheet en móvil) y respetan la zona segura.
 * `data-mobile-action-bar` hace que los toasts se apilen encima (ver globals.css y el Toaster raíz).
 */
export const MOBILE_ACTION_BAR = { "data-mobile-action-bar": "" } as const;

/** Barra de acciones: fija abajo en móvil y al pie del formulario en escritorio. */
export function SaveBar({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      {...MOBILE_ACTION_BAR}
      className={cn(
        "sticky bottom-0 z-20 -mx-4 flex flex-col gap-2 border-t bg-background/95 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur supports-[backdrop-filter]:bg-background/80",
        "md:static md:mx-0 md:flex-row md:items-center md:justify-end md:border-0 md:bg-transparent md:p-0 md:backdrop-blur-none",
        className,
      )}
    >
      {children}
    </div>
  );
}
