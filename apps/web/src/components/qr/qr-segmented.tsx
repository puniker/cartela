"use client";

import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export type QrSegmentedOption<T extends string> = { value: T; label: string; icon?: ReactNode };

/**
 * Control segmentado del editor de QR (Pencil Dl3YS: «Forma de los puntos», «Centro del
 * código»), con el aspecto de las pestañas de «02 · Sistema»: bandeja `muted`, opción elegida
 * blanca con `shadow-tab` y negrita. Por dentro son radios nativos (flechas para moverse).
 */
export function QrSegmented<T extends string>({
  id,
  label,
  value,
  options,
  onChange,
  describedBy,
}: {
  /** Prefijo de ids y `name` de los radios. */
  id: string;
  label: string;
  value: T;
  options: readonly QrSegmentedOption<T>[];
  onChange: (value: T) => void;
  describedBy?: string;
}) {
  const labelId = `${id}-titulo`;
  return (
    <div className="flex flex-col gap-2.5">
      <p id={labelId} className="text-[15px] font-bold">
        {label}
      </p>
      <div
        role="radiogroup"
        aria-labelledby={labelId}
        aria-describedby={describedBy}
        className="grid auto-cols-fr grid-flow-col gap-1 rounded-md bg-muted p-1"
      >
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <label
              key={option.value}
              className={cn(
                "flex min-h-11 min-w-0 cursor-pointer items-center justify-center gap-1.5 rounded-[10px] px-1.5 text-center text-sm leading-tight",
                "has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring has-[:focus-visible]:ring-offset-2",
                selected ? "bg-card font-bold shadow-tab" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <input
                type="radio"
                name={id}
                value={option.value}
                checked={selected}
                onChange={() => onChange(option.value)}
                className="sr-only"
              />
              {option.icon}
              <span className="min-w-0">{option.label}</span>
            </label>
          );
        })}
      </div>
    </div>
  );
}
