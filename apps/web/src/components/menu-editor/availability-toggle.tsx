"use client";

import { useId } from "react";

import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

/**
 * Interruptor de disponibilidad de la fila del plato (diseño doPdN): Switch con el estado
 * debajo («Disponible» en verde, «Agotado»). Nombre accesible «Disponible: <plato>»; el
 * estado va en `aria-checked`. Por debajo de 1280 px solo se ve el interruptor.
 */
export function AvailabilityToggle({
  checked,
  dishName,
  onChange,
  disabled,
  className,
}: {
  checked: boolean;
  dishName: string;
  onChange: (next: boolean) => void;
  disabled?: boolean;
  className?: string;
}) {
  const id = useId();
  return (
    <div className={cn("relative z-10 flex shrink-0 flex-col items-center justify-center gap-1 xl:w-21", className)}>
      <Switch
        id={id}
        checked={checked}
        disabled={disabled}
        onCheckedChange={onChange}
        aria-label={`Disponible: ${dishName}`}
      />
      <Label
        htmlFor={id}
        aria-hidden="true"
        className={cn("cursor-pointer text-xs font-bold max-xl:hidden", checked ? "text-success" : "text-foreground")}
      >
        {checked ? "Disponible" : "Agotado"}
      </Label>
    </div>
  );
}
