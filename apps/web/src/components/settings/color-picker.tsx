"use client";

import { CheckIcon, InfoIcon } from "lucide-react";
import { useState, type CSSProperties, type ReactNode } from "react";

import { Field, FieldDescription, FieldError, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { DEFAULT_PRIMARY, prefersWhiteText } from "@/lib/menu-colors";
import { COLOR_SWATCHES, normalizeHexColor, SETTINGS_MESSAGES } from "@/lib/settings/validation";
import { cn } from "@/lib/utils";

export type ColorSwatch = { hex: string; name: string };

/** Opción «Automático» del selector opcional (acento y fondo de la carta). */
export type ColorAutoOption = {
  /** Nombre accesible del radio, p. ej. «Automático (el color principal)». */
  ariaLabel: string;
  /** Color efectivo en automático (`#RRGGBB`): lo muestra el input de color nativo. */
  color: string;
  /** Punto de 16 px con el color efectivo: estilo en línea o clases de tokens. */
  dot: { style?: CSSProperties; className?: string };
};

type CommonProps = {
  /** Prefijo único por selector: ids, `name` de los radios y ids de ayuda/error. */
  idPrefix: string;
  legend: string;
  /** Ayuda bajo el `legend`. */
  description?: ReactNode;
  swatches?: readonly ColorSwatch[];
  error?: string | null;
  /** Aviso de ajuste de color (contenedor `role="status"` siempre montado). */
  notice?: string | null;
};

/** Anillo de selección de una muestra (también de «Automático» y del input de color). */
const SELECTED_RING = "ring-2 ring-foreground ring-offset-2 ring-offset-card";

/**
 * Selector de color: muestras (`role="radiogroup"` con radios nativos, flechas para moverse) +
 * «Otro color» (input color nativo y campo hex). `value` siempre es un `#RRGGBB` válido en
 * mayúsculas; el texto hex puede estar a medias y solo actualiza `value` cuando es válido.
 */
export function ColorPicker({
  value,
  onChange,
  ...props
}: CommonProps & { value: string; onChange: (hex: string) => void }) {
  return <ColorPickerBase {...props} value={value} onChange={(hex) => (hex ? onChange(hex) : undefined)} />;
}

/**
 * Base de `ColorPicker` y del selector opcional (`components/design/optional-color-picker.tsx`).
 * Con `auto`, `value` puede ser `null` (= automático): hay una opción «Automático» al principio
 * del grupo y vaciar el campo hex al salir de él vuelve a automático, sin error.
 */
export function ColorPickerBase({
  idPrefix,
  legend,
  description,
  swatches = COLOR_SWATCHES,
  value,
  onChange,
  auto,
  error,
  notice,
}: CommonProps & {
  value: string | null;
  onChange: (hex: string | null) => void;
  auto?: ColorAutoOption;
}) {
  const [text, setText] = useState(value ?? "");
  const [textError, setTextError] = useState<string | null>(null);
  // Si `value` cambia desde fuera (muestra, descartar cambios...), el texto lo sigue.
  const [previous, setPrevious] = useState(value);
  if (previous !== value) {
    setPrevious(value);
    if (normalizeHexColor(text) !== value) setText(value ?? "");
    setTextError(null);
  }

  const isSwatch = swatches.some((s) => s.hex === value);
  const isCustom = value !== null && !isSwatch;

  function choose(hex: string | null) {
    onChange(hex);
    setText(hex ?? "");
    setTextError(null);
  }

  const shownError = textError ?? error ?? null;
  const hexId = `${idPrefix}-hex`;
  const descriptionId = description ? `${idPrefix}-descripcion` : undefined;
  const radioName = `${idPrefix}-muestra`;

  return (
    <FieldSet className="gap-4">
      <div className="flex flex-col gap-1">
        <FieldLegend className="mb-0 text-sm">{legend}</FieldLegend>
        {description ? <FieldDescription id={descriptionId}>{description}</FieldDescription> : null}
      </div>
      <div role="radiogroup" aria-label="Colores sugeridos" aria-describedby={descriptionId} className="flex flex-wrap gap-3">
        {auto ? (
          <label
            className={cn(
              "relative inline-flex h-11 cursor-pointer items-center gap-2 rounded-full border px-4 text-sm font-medium outline-none has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring",
              value === null && SELECTED_RING,
            )}
          >
            <input
              type="radio"
              name={radioName}
              value=""
              checked={value === null}
              onChange={() => choose(null)}
              aria-label={auto.ariaLabel}
              className="sr-only"
            />
            <span aria-hidden="true" style={auto.dot.style} className={cn("size-4 shrink-0 rounded-full", auto.dot.className)} />
            <span aria-hidden="true">Automático</span>
            {value === null ? <CheckIcon aria-hidden="true" className="size-4" strokeWidth={2.5} /> : null}
          </label>
        ) : null}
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
                name={radioName}
                value={swatch.hex}
                checked={selected}
                onChange={() => choose(swatch.hex)}
                aria-label={swatch.name}
                className="sr-only"
              />
              <span
                aria-hidden="true"
                style={{ backgroundColor: swatch.hex }}
                className={cn(
                  "flex size-11 items-center justify-center rounded-full",
                  prefersWhiteText(swatch.hex) ? "text-white" : "text-black",
                  selected ? SELECTED_RING : "ring-1 ring-input",
                )}
              >
                {selected ? <CheckIcon className="size-5" strokeWidth={2.5} /> : null}
              </span>
            </label>
          );
        })}
      </div>

      <Field data-invalid={shownError ? true : undefined} className="gap-2">
        <FieldLabel htmlFor={hexId}>Otro color</FieldLabel>
        <div className="flex items-center gap-3">
          <input
            type="color"
            aria-label="Elegir otro color en la paleta"
            value={(value ?? auto?.color ?? DEFAULT_PRIMARY).toLowerCase()}
            onChange={(e) => choose(e.target.value.toUpperCase())}
            className={cn(
              "size-11 shrink-0 cursor-pointer rounded-md border border-input bg-transparent p-1 shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring md:size-9 dark:bg-input/30",
              isCustom && SELECTED_RING,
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
            placeholder={auto ? "#RRGGBB" : undefined}
            value={text}
            aria-invalid={shownError ? true : undefined}
            aria-describedby={`${hexId}-ayuda${shownError ? ` ${hexId}-error` : ""}`}
            onChange={(e) => {
              let next = e.target.value.trim();
              if (next && !next.startsWith("#")) next = `#${next}`;
              setText(next);
              const hex = normalizeHexColor(next);
              if (hex) {
                setTextError(null);
                onChange(hex);
              }
            }}
            onBlur={() => {
              // Vaciar el campo en el selector opcional = volver a automático (sin error).
              if (auto && text.trim() === "") {
                if (value !== null) onChange(null);
                setTextError(null);
                return;
              }
              setTextError(normalizeHexColor(text) ? null : SETTINGS_MESSAGES.colorInvalid);
            }}
            className="w-36 font-mono uppercase placeholder:normal-case"
          />
        </div>
        <FieldDescription id={`${hexId}-ayuda`}>
          Elige en la paleta o escribe el código, por ejemplo #1F4E79.
        </FieldDescription>
        {shownError ? <FieldError id={`${hexId}-error`}>{shownError}</FieldError> : null}
      </Field>

      {/* Siempre montado (vacío si no aplica) para que el lector de pantalla lo anuncie al rellenarse. */}
      <p role="status" className="flex items-start gap-2 text-sm text-muted-foreground empty:sr-only">
        {notice ? (
          <>
            <InfoIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <span>{notice}</span>
          </>
        ) : null}
      </p>
    </FieldSet>
  );
}
