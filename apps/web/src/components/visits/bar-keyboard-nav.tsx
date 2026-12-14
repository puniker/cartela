"use client";

import type { KeyboardEvent, ReactNode } from "react";

/**
 * Recorrido con teclado de las barras de un gráfico (`[data-bar]`), con un solo punto de
 * tabulación («roving tabindex»): ←/→ día a día, Inicio/Fin al primero y al último. Las barras
 * las pinta el servidor; esto solo mueve el foco (y con él, el tooltip de CSS).
 */
export function BarKeyboardNav({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const keys = ["ArrowLeft", "ArrowRight", "Home", "End"];
    if (!keys.includes(event.key)) return;
    const bars = [...event.currentTarget.querySelectorAll<HTMLElement>("[data-bar]")];
    const index = bars.indexOf(document.activeElement as HTMLElement);
    if (index < 0 || bars.length === 0) return;
    event.preventDefault();
    const next =
      event.key === "Home"
        ? 0
        : event.key === "End"
          ? bars.length - 1
          : Math.min(bars.length - 1, Math.max(0, index + (event.key === "ArrowRight" ? 1 : -1)));
    for (const [i, bar] of bars.entries()) bar.tabIndex = i === next ? 0 : -1;
    bars[next]?.focus();
  }

  return (
    // El grupo recibe las teclas de sus barras (que son las enfocables).
    <div role="group" aria-label={label} className={className} onKeyDown={onKeyDown}>
      {children}
    </div>
  );
}
