"use client";

import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * Las barras de acción fijas van pegadas al borde inferior en móvil y respetan la zona segura.
 * `data-mobile-action-bar` oculta la barra de pestañas del panel y hace que los toasts se apilen
 * encima (ver globals.css y el Toaster raíz).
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
