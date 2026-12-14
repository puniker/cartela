"use client";

import { CheckIcon, PipetteIcon } from "lucide-react";

import { isLightColor, type QrSwatch } from "@/lib/qr-design/editor-state";
import { cn } from "@/lib/utils";

const SELECTED_RING = "ring-2 ring-foreground ring-offset-2 ring-offset-card";

/**
 * «Color del código» (Pencil Dl3YS): muestras de 44 px (radios nativos) y un cuentagotas que abre
 * la paleta nativa para cualquier otro color. `value` siempre es `#RRGGBB` en mayúsculas.
 * `invalid` + `describedBy`: el contraste no deja guardar y el aviso lo explica.
 */
export function QrCodeColor({
  id,
  swatches,
  value,
  onChange,
  invalid = false,
  describedBy,
}: {
  id: string;
  swatches: readonly QrSwatch[];
  value: string;
  onChange: (hex: string) => void;
  invalid?: boolean;
  describedBy?: string;
}) {
  const labelId = `${id}-titulo`;
  const isSwatch = swatches.some((s) => s.hex === value);

  return (
    <div className="flex flex-col gap-2.5">
      <p id={labelId} className="text-[15px] font-bold">
        Color del código
      </p>
      <div className="flex flex-wrap items-center gap-2.5">
        <div
          role="radiogroup"
          aria-labelledby={labelId}
          aria-describedby={describedBy}
          aria-invalid={invalid || undefined}
          className="flex flex-wrap gap-2.5"
        >
          {swatches.map((swatch) => {
            const selected = swatch.hex === value;
            return (
              <label
                key={swatch.hex}
                title={swatch.name}
                className="relative inline-flex size-11 cursor-pointer items-center justify-center rounded-full has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring has-[:focus-visible]:ring-offset-2"
              >
                <input
                  type="radio"
                  name={`${id}-muestra`}
                  value={swatch.hex}
                  checked={selected}
                  onChange={() => onChange(swatch.hex)}
                  aria-label={swatch.name}
                  className="sr-only"
                />
                {/* Color de la muestra = dato (excepción «muestras del selector de color»). */}
                <span
                  aria-hidden="true"
                  style={{ backgroundColor: swatch.hex }}
                  className={cn(
                    "flex size-11 items-center justify-center rounded-full",
                    isLightColor(swatch.hex) ? "text-black" : "text-white",
                    selected ? SELECTED_RING : "ring-1 ring-border",
                  )}
                >
                  {selected ? <CheckIcon className="size-5" strokeWidth={2.5} /> : null}
                </span>
              </label>
            );
          })}
        </div>
        <label
          title="Otro color"
          className={cn(
            "relative inline-flex size-11 cursor-pointer items-center justify-center rounded-full border-[1.5px] border-border-strong bg-card hover:bg-muted",
            "has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring has-[:focus-visible]:ring-offset-2",
            !isSwatch && SELECTED_RING,
          )}
          style={!isSwatch ? { backgroundColor: value } : undefined}
        >
          <input
            type="color"
            aria-label={isSwatch ? "Otro color del código" : `Otro color del código (elegido: ${value})`}
            aria-describedby={describedBy}
            value={value.toLowerCase()}
            onChange={(e) => onChange(e.target.value.toUpperCase())}
            // Cubre la etiqueta entera, borde incluido: objetivo de 44 × 44 px.
            className="absolute -top-[1.5px] -left-[1.5px] size-11 cursor-pointer opacity-0"
          />
          <PipetteIcon
            aria-hidden="true"
            className={cn("size-[18px]", !isSwatch && (isLightColor(value) ? "text-black" : "text-white"))}
          />
        </label>
      </div>
    </div>
  );
}
