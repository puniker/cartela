"use client";

import type { ReactNode } from "react";

import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { cn } from "@/lib/utils";

/** Tarjeta de opción del editor (patrón «radio-card», ux §3). */
export const radioCardClass =
  "relative flex min-h-11 cursor-pointer rounded-lg border border-input p-3 font-normal leading-snug hover:bg-accent/50 has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-accent";

/**
 * Grupo de radios con título visible (`aria-labelledby`) y tarjetas. `layout`:
 * - `vertical`: punto arriba a la izquierda, ilustración centrada y texto debajo (forma).
 * - `horizontal`: punto + texto en una fila (título, tipo de icono).
 */
export function QrRadioCards<T extends string>({
  id,
  title,
  value,
  onChange,
  options,
  layout = "horizontal",
  className,
}: {
  /** Id del título visible; las opciones usan `${id}-${value}`. */
  id: string;
  title: string;
  value: T;
  onChange: (value: T) => void;
  options: readonly {
    value: T;
    label: ReactNode;
    illustration?: ReactNode;
    extra?: ReactNode;
    disabled?: boolean;
    describedBy?: string;
  }[];
  layout?: "vertical" | "horizontal";
  className?: string;
}) {
  return (
    <div className="flex flex-col gap-2">
      <p id={id} className="text-sm font-medium">
        {title}
      </p>
      <RadioGroup
        value={value}
        onValueChange={(next) => {
          const option = options.find((o) => o.value === next);
          if (option && !option.disabled) onChange(option.value);
        }}
        aria-labelledby={id}
        className={cn("gap-2", className)}
      >
        {options.map((option) => {
          const optionId = `${id}-${option.value}`;
          const item = (
            <RadioGroupItem
              id={optionId}
              value={option.value}
              disabled={option.disabled}
              aria-describedby={option.describedBy}
              className={layout === "vertical" ? "absolute top-2 left-2" : "mt-px"}
            />
          );
          if (layout === "vertical") {
            return (
              <Label
                key={option.value}
                htmlFor={optionId}
                className={cn(
                  radioCardClass,
                  "min-h-[88px] flex-col items-center justify-center gap-2 pt-5 text-center",
                  option.disabled && "cursor-not-allowed opacity-60 hover:bg-transparent",
                )}
              >
                {item}
                {option.illustration}
                <span className="text-sm">{option.label}</span>
              </Label>
            );
          }
          const content = (
            <>
              {item}
              <span className="flex min-w-0 items-center gap-2 text-sm">
                {option.illustration}
                {option.label}
              </span>
            </>
          );
          if (!option.extra) {
            return (
              <Label
                key={option.value}
                htmlFor={optionId}
                className={cn(
                  radioCardClass,
                  "items-start gap-3",
                  option.disabled && "cursor-not-allowed opacity-60 hover:bg-transparent",
                )}
              >
                {content}
              </Label>
            );
          }
          // Con texto extra (que puede llevar un enlace): el enlace no puede ir dentro del <label>.
          return (
            <div key={option.value} className={cn(radioCardClass, "cursor-default flex-col gap-1 p-0 hover:bg-transparent")}>
              <Label
                htmlFor={optionId}
                className={cn(
                  "flex min-h-11 items-start gap-3 rounded-lg p-3 pb-1 font-normal leading-snug",
                  option.disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer hover:bg-accent/50",
                )}
              >
                {content}
              </Label>
              <div className="px-3 pb-3 pl-10">{option.extra}</div>
            </div>
          );
        })}
      </RadioGroup>
    </div>
  );
}
