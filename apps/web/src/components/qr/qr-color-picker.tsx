"use client";

import { CheckIcon } from "lucide-react";
import { useState } from "react";

import { Field, FieldDescription, FieldError, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { isLightColor, type QrSwatch } from "@/lib/qr-design/editor-state";
import { normalizeHexColor, SETTINGS_MESSAGES } from "@/lib/settings/validation";
import { cn } from "@/lib/utils";

/**
 * Selector de color del editor de QR: muestras + «Otro color» (input color nativo y campo hex).
 * Inspirado en `components/settings/color-picker.tsx` (que no se toca: lo usa «Diseño de la
 * carta»; unificarlos queda como deuda). Diferencias: muestras y textos por props, check oscuro
 * en muestras claras y estado inválido por contraste (`invalid` + `describedBy`).
 *
 * `value` siempre es un `#RRGGBB` válido en mayúsculas; el hex a medio escribir no cambia el
 * diseño y solo da error al salir del campo.
 */
export function QrColorPicker({
  legend,
  idPrefix,
  swatches,
  swatchesLabel,
  paletteLabel,
  value,
  onChange,
  invalid = false,
  describedBy,
  error,
}: {
  legend: string;
  /** Prefijo de ids: `${idPrefix}-hex`, `${idPrefix}-hex-ayuda`… */
  idPrefix: string;
  swatches: readonly QrSwatch[];
  /** `aria-label` del grupo de muestras («Colores sugeridos para los módulos»). */
  swatchesLabel: string;
  /** `aria-label` del input de color nativo. */
  paletteLabel: string;
  value: string;
  onChange: (hex: string) => void;
  /** Contraste insuficiente: marca el campo hex como inválido. */
  invalid?: boolean;
  /** Ids extra para `aria-describedby` del campo hex (p. ej. el aviso de contraste). */
  describedBy?: string;
  /** Error del servidor para este color. */
  error?: string | null;
}) {
  const [text, setText] = useState(value);
  const [textError, setTextError] = useState<string | null>(null);
  const [syncedValue, setSyncedValue] = useState(value);

  // El valor puede cambiar desde fuera (muestra, restablecer, descartar, deshacer): el texto lo sigue.
  if (value !== syncedValue) {
    setSyncedValue(value);
    setText(value);
    setTextError(null);
  }

  const isSwatch = swatches.some((swatch) => swatch.hex === value);
  const hexId = `${idPrefix}-hex`;
  const helpId = `${hexId}-ayuda`;
  const errorId = `${hexId}-error`;
  const shownError = textError ?? error ?? null;
  const describedByIds = [helpId, shownError ? errorId : null, describedBy].filter(Boolean).join(" ");

  function choose(hex: string) {
    onChange(hex);
    setText(hex);
    setTextError(null);
  }

  return (
    <FieldSet className="min-w-0 gap-4">
      <FieldLegend variant="label" className="mb-0">
        {legend}
      </FieldLegend>
      <div role="radiogroup" aria-label={swatchesLabel} className="flex flex-wrap gap-3">
        {swatches.map((swatch) => {
          const selected = swatch.hex === value;
          return (
            <label
              key={swatch.hex}
              title={swatch.name}
              className="relative inline-flex size-11 cursor-pointer items-center justify-center rounded-full outline-none has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring"
            >
              <input
                type="radio"
                name={`${idPrefix}-muestra`}
                value={swatch.hex}
                checked={selected}
                onChange={() => choose(swatch.hex)}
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
                  selected ? "ring-2 ring-foreground ring-offset-2 ring-offset-card" : "ring-1 ring-input",
                )}
              >
                {selected ? <CheckIcon className="size-5" strokeWidth={2.5} /> : null}
              </span>
            </label>
          );
        })}
      </div>

      <Field data-invalid={shownError || invalid ? true : undefined} className="gap-2">
        <FieldLabel htmlFor={hexId}>Otro color</FieldLabel>
        <div className="flex items-center gap-3">
          <input
            type="color"
            aria-label={paletteLabel}
            value={value.toLowerCase()}
            onChange={(e) => choose(e.target.value.toUpperCase())}
            className={cn(
              "size-11 shrink-0 cursor-pointer rounded-md border border-input bg-transparent p-1 shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring md:size-9 dark:bg-input/30",
              !isSwatch && "ring-2 ring-foreground ring-offset-2 ring-offset-card",
            )}
          />
          <Input
            id={hexId}
            type="text"
            inputMode="text"
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            maxLength={7}
            value={text}
            aria-invalid={shownError || invalid ? true : undefined}
            aria-describedby={describedByIds}
            onChange={(e) => {
              let next = e.target.value.trim();
              if (next && !next.startsWith("#")) next = `#${next}`;
              setText(next);
              const hex = normalizeHexColor(next);
              if (hex) {
                setTextError(null);
                setSyncedValue(hex);
                onChange(hex);
              }
            }}
            onBlur={() => {
              const hex = normalizeHexColor(text);
              if (hex) setText(hex);
              setTextError(hex ? null : SETTINGS_MESSAGES.colorInvalid);
            }}
            className="w-36 font-mono uppercase"
          />
        </div>
        <FieldDescription id={helpId}>Elige en la paleta o escribe el código, por ejemplo #1F4E79.</FieldDescription>
        {shownError ? <FieldError id={errorId}>{shownError}</FieldError> : null}
      </Field>
    </FieldSet>
  );
}
