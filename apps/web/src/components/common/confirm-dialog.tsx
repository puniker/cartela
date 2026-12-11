"use client";

import { useState, type ComponentProps, type ReactNode, type RefObject } from "react";

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

type ButtonVariant = ComponentProps<typeof Button>["variant"];

/**
 * Confirmación sobre el AlertDialog de shadcn: foco atrapado, Escape cierra, foco inicial en
 * "Cancelar" y, al cerrar, el foco vuelve al disparador. Mientras se confirma no se puede cerrar.
 * `onConfirm` puede ser una server action envuelta o cualquier función.
 *
 * Dos modos:
 * - Con disparador (`triggerLabel`): pinta su propio botón y gestiona su estado.
 * - Controlado y sin disparador (`open` + `onOpenChange`, sin `triggerLabel`): para abrirlo desde
 *   otro sitio, p. ej. un elemento de un DropdownMenu. Pasa `returnFocusRef` para devolver el foco
 *   al cerrar (sin disparador propio, Radix no sabe adónde devolverlo).
 */
export function ConfirmDialog({
  triggerLabel,
  triggerVariant = "outline",
  triggerClassName,
  open: openProp,
  onOpenChange,
  returnFocusRef,
  title,
  description,
  confirmLabel = "Confirmar",
  cancelLabel = "Cancelar",
  onConfirm,
  danger = true,
}: {
  /** Contenido del botón disparador. Sin él no se pinta disparador (modo controlado). */
  triggerLabel?: ReactNode;
  triggerVariant?: ButtonVariant;
  /** Clases extra para el botón disparador (p. ej. ancho completo en un menú). */
  triggerClassName?: string;
  /** Estado abierto controlado desde fuera. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Elemento que recibe el foco al cerrar (útil en el modo sin disparador). */
  returnFocusRef?: RefObject<HTMLElement | null>;
  title: string;
  description?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void | Promise<void>;
  danger?: boolean;
}) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const open = openProp ?? uncontrolledOpen;

  function setOpen(next: boolean) {
    if (openProp === undefined) setUncontrolledOpen(next);
    onOpenChange?.(next);
  }

  return (
    <AlertDialog open={open} onOpenChange={(next) => (pending ? undefined : setOpen(next))}>
      {triggerLabel !== undefined ? (
        <AlertDialogTrigger asChild>
          <Button variant={triggerVariant} className={triggerClassName}>
            {triggerLabel}
          </Button>
        </AlertDialogTrigger>
      ) : null}
      <AlertDialogContent
        onCloseAutoFocus={
          returnFocusRef
            ? (event) => {
                event.preventDefault();
                returnFocusRef.current?.focus();
              }
            : undefined
        }
      >
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          {description ? (
            <AlertDialogDescription asChild>
              <div>{description}</div>
            </AlertDialogDescription>
          ) : null}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>{cancelLabel}</AlertDialogCancel>
          <Button
            variant={danger ? "destructive" : "default"}
            disabled={pending}
            aria-busy={pending || undefined}
            onClick={async () => {
              setPending(true);
              try {
                await onConfirm();
              } finally {
                setPending(false);
                setOpen(false);
              }
            }}
          >
            {pending ? <Spinner aria-hidden="true" role={undefined} aria-label={undefined} /> : null}
            {confirmLabel}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
