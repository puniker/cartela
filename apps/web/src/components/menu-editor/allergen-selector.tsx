"use client";

import { AllergenIcon } from "@/components/allergens/allergen-icon";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { allergenCountLabel } from "@/lib/menu-editor/dish-form";
import type { AllergenOption } from "@/lib/menu-editor/types";

/**
 * Selector de alérgenos (§7.8): cuadrícula de tarjetas con Checkbox, icono de siempre + texto
 * fijo en castellano (tabla `allergens`). Cada Checkbox mantiene `name="allergens"` y
 * `value=<código>`, así que el formulario envía los mismos campos que antes.
 */
export function AllergenSelector({
  id,
  options,
  selected,
  onChange,
  error,
}: {
  id: string;
  options: readonly AllergenOption[];
  selected: readonly string[];
  onChange: (codes: string[]) => void;
  error?: string;
}) {
  const set = new Set(selected);
  const count = options.filter((o) => set.has(o.code)).length;

  function toggle(code: string, checked: boolean) {
    const next = new Set(selected);
    if (checked) next.add(code);
    else next.delete(code);
    onChange(options.map((o) => o.code).filter((c) => next.has(c)));
  }

  return (
    <fieldset
      id={id}
      tabIndex={-1}
      aria-describedby={`${id}-ayuda ${id}-resumen${error ? ` ${id}-error` : ""}`}
      aria-invalid={error ? true : undefined}
      className="flex flex-col gap-3 outline-none"
    >
      <legend className="sr-only">Alérgenos que contiene</legend>
      <p id={`${id}-ayuda`} className="text-sm text-muted-foreground">
        Marca todos los que lleve el plato, aunque sea en poca cantidad o en la salsa.
      </p>
      <div className="grid grid-cols-1 gap-2 min-[360px]:grid-cols-2 sm:grid-cols-3">
        {options.map((option) => {
          const checked = set.has(option.code);
          const checkboxId = `${id}-${option.code}`;
          return (
            <Label
              key={option.code}
              htmlFor={checkboxId}
              className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 font-normal hover:bg-accent/50 has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-accent has-[[data-state=checked]]:font-medium"
            >
              <Checkbox
                id={checkboxId}
                name="allergens"
                value={option.code}
                checked={checked}
                onCheckedChange={(value) => toggle(option.code, value === true)}
              />
              <AllergenIcon code={option.code} className="size-5 shrink-0" />
              <span className="leading-tight">{option.label}</span>
            </Label>
          );
        })}
      </div>
      <p id={`${id}-resumen`} className="text-sm font-medium text-muted-foreground" aria-live="polite">
        {allergenCountLabel(count)}
      </p>
      {error ? (
        <p id={`${id}-error`} className="text-sm font-medium text-destructive">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
