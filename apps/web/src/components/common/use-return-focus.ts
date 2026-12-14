"use client";

import { useCallback, useLayoutEffect, useRef } from "react";

/**
 * Devuelve el foco al elemento que abrió un diálogo controlado sin `DialogTrigger` (Radix solo
 * sabe volver a su propio disparador; sin él, el foco acaba en `<body>`). Guarda el elemento
 * enfocado al abrir (en un layout effect: antes de que Radix mueva el foco dentro) y devuelve el
 * manejador para `onCloseAutoFocus` del contenido del diálogo u hoja. Si el elemento ya no está
 * en la página (p. ej. se ha borrado), deja el comportamiento por defecto.
 */
export function useReturnFocus(open: boolean): (event: Event) => void {
  const openerRef = useRef<HTMLElement | null>(null);

  useLayoutEffect(() => {
    if (!open) return;
    const active = document.activeElement;
    openerRef.current = active instanceof HTMLElement && active !== document.body ? active : null;
  }, [open]);

  return useCallback((event: Event) => {
    const opener = openerRef.current;
    openerRef.current = null;
    if (!opener?.isConnected) return;
    event.preventDefault();
    opener.focus();
  }, []);
}
