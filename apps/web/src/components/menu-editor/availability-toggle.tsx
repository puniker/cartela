"use client";

import { useId } from "react";

import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

/**
 * Interruptor de disponibilidad compacto para la fila del plato (§7.4): Switch con la
 * etiqueta de estado debajo. Nombre accesible "Disponible: <plato>"; el estado va en
 * `aria-checked`. La etiqueta visible también conmuta el Switch al pulsarla.
 */
export function AvailabilityToggle({
  checked,
  dishName,
  onChange,
  disabled,
}: {
  checked: boolean;
  dishName: string;
  onChange: (next: boolean) => void;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <div className="relative z-10 flex min-w-20 shrink-0 flex-col items-center justify-center gap-1.5">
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
        className={cn("cursor-pointer text-xs", checked ? "text-muted-foreground" : "text-destructive")}
      >
        {checked ? "Disponible" : "Agotado"}
      </Label>
    </div>
  );
}

/** Interruptor de fila completa: etiqueta y descripción a la izquierda, Switch a la derecha. */
export function ToggleRow({
  checked,
  onChange,
  label,
  description,
  id,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  /** Estado en texto (p. ej. "Se muestra en la carta" / "Agotado: no aparece en la carta"). */
  description: string;
  id?: string;
}) {
  const generated = useId();
  const switchId = id ?? generated;
  return (
    <div className="flex items-center justify-between gap-4 rounded-lg border p-4">
      <div className="flex flex-col gap-1">
        <Label htmlFor={switchId} className="cursor-pointer">
          {label}
        </Label>
        <p
          id={`${switchId}-estado`}
          className={cn("text-sm", checked ? "text-muted-foreground" : "font-medium text-destructive")}
        >
          {description}
        </p>
      </div>
      <Switch
        id={switchId}
        checked={checked}
        onCheckedChange={onChange}
        aria-describedby={`${switchId}-estado`}
      />
    </div>
  );
}
