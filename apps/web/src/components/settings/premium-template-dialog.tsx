"use client";

import type { RefObject } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

/**
 * Hoja informativa de una plantilla del plan de pago. No es un error ni una venta:
 * sin precios, sin botón de pago y sin formularios.
 *
 * Controlada y sin disparador propio (se abre desde cualquier tarjeta premium): al cerrar,
 * el foco vuelve a `returnFocusRef`, la tarjeta que la abrió.
 */
export function PremiumTemplateDialog({
  open,
  onOpenChange,
  returnFocusRef,
  templateName,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  returnFocusRef: RefObject<HTMLElement | null>;
  templateName: string;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          returnFocusRef.current?.focus();
        }}
      >
        <DialogHeader>
          <DialogTitle>Plantilla {templateName}</DialogTitle>
          <DialogDescription>
            Esta plantilla estará incluida en el plan de pago, que llegará más adelante. De momento puedes usar Clásica,
            Moderna o Minimal sin coste.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild>
            <Button className="w-full sm:w-auto">Entendido</Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
