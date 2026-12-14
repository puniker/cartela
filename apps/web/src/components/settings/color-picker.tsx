"use client";

import { CheckIcon, InfoIcon, PipetteIcon } from "lucide-react";
import { useState } from "react";

import { FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { prefersWhiteText } from "@/lib/menu-colors";
import { normalizeHexColor, SETTINGS_MESSAGES } from "@/lib/settings/validation";
import { cn } from "@/lib/utils";

export type ColorSwatch = { hex: string; name: string };

/** Anillo de selección de una muestra. */
const SELECTED_RING = "ring-2 ring-foreground ring-offset-2 ring-offset-card";

/**
 * «Color del local» (Pencil, «Diseño de la carta»): muestras de 44 px (`role="radiogroup"` con
 * radios nativos: flechas para moverse) y la píldora «Otro color», que despliega la paleta
 * nativa y el código hex. `value` siempre es `#RRGGBB` en mayúsculas.
 */
export function BrandColorPicker({
  idPrefix,
  labelledBy,
  describedBy,
  swatches,
  value,
  onChange,
  error,
  notice,
}: {
  /** Prefijo único: ids y `name` de los radios. */
  idPrefix: string;
  /** Id del título de la tarjeta (nombre accesible del grupo). */
  labelledBy: string;
  describedBy?: string;
  swatches: readonly ColorSwatch[];
  value: string;
  onChange: (hex: string) => void;
  error?: string | null;
  /** Aviso de ajuste de color (contenedor `role="status"` siempre montado). */
  notice?: string | null;
}) {
  const isSwatch = swatches.some((s) => s.hex === value);
  const [open, setOpen] = useState(!isSwatch);
  const customOpen = open || !isSwatch;
  const panelId = `${idPrefix}-otro`;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2.5">
        <div role="radiogroup" aria-labelledby={labelledBy} aria-describedby={describedBy} className="flex flex-wrap gap-2.5">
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
                  name={`${idPrefix}-muestra`}
                  value={swatch.hex}
                  checked={selected}
                  onChange={() => {
                    setOpen(false);
                    onChange(swatch.hex);
                  }}
                  aria-label={swatch.name}
                  className="sr-only"
                />
                <span
                  aria-hidden="true"
                  style={{ backgroundColor: swatch.hex }}
                  className={cn(
                    "flex size-11 items-center justify-center rounded-full",
                    prefersWhiteText(swatch.hex) ? "text-white" : "text-black",
                    selected ? SELECTED_RING : "ring-1 ring-border",
                  )}
                >
                  {selected ? <CheckIcon className="size-5" strokeWidth={2.5} /> : null}
                </span>
              </label>
            );
          })}
        </div>
        <button
          type="button"
          aria-expanded={customOpen}
          aria-controls={panelId}
          onClick={() => setOpen((current) => !current || !isSwatch)}
          className={cn(
            "inline-flex h-11 cursor-pointer items-center gap-2 rounded-full border-[1.5px] border-border-strong bg-card px-3.5 text-[15px] font-bold hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none",
            !isSwatch && SELECTED_RING,
          )}
        >
          {isSwatch ? (
            <PipetteIcon aria-hidden="true" className="size-[18px]" />
          ) : (
            <span aria-hidden="true" className="size-[18px] rounded-full ring-1 ring-border" style={{ backgroundColor: value }} />
          )}
          Otro color
          {!isSwatch ? <span className="sr-only"> (elegido: {value})</span> : null}
        </button>
      </div>

      {customOpen ? (
        <div id={panelId}>
          <HexColorInput idPrefix={idPrefix} value={value} onChange={onChange} error={error} />
        </div>
      ) : error ? (
        <FieldError>{error}</FieldError>
      ) : null}

      <ColorNotice notice={notice} />
    </div>
  );
}

/**
 * Acento o fondo de la carta (Pencil: caja «Automático» con desplegable). `null` = automático.
 * Desplegable nativo con «Automático», las muestras y «Otro color…», que muestra la paleta y el
 * código hex.
 */
export function AutoColorSelect({
  idPrefix,
  label,
  help,
  swatches,
  value,
  autoColor,
  onChange,
  error,
  notice,
}: {
  idPrefix: string;
  label: string;
  /** Ayuda bajo el campo, p. ej. «Automático: sale del color del local.». */
  help: string;
  swatches: readonly ColorSwatch[];
  value: string | null;
  /** Color efectivo en automático: punto de partida de «Otro color…». */
  autoColor: string;
  onChange: (hex: string | null) => void;
  error?: string | null;
  notice?: string | null;
}) {
  const isSwatch = value !== null && swatches.some((s) => s.hex === value);
  const [customChosen, setCustomChosen] = useState(false);
  const mode = value === null ? "auto" : !isSwatch || customChosen ? "otro" : value;
  const selectId = `${idPrefix}-modo`;
  const helpId = `${idPrefix}-ayuda`;

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <Label htmlFor={selectId}>{label}</Label>
      <NativeSelect
        id={selectId}
        value={mode}
        aria-describedby={helpId}
        wrapperClassName="w-full"
        className="w-full"
        onChange={(event) => {
          const next = event.target.value;
          if (next === "auto") {
            setCustomChosen(false);
            onChange(null);
          } else if (next === "otro") {
            setCustomChosen(true);
            onChange(value ?? autoColor);
          } else {
            setCustomChosen(false);
            onChange(next);
          }
        }}
      >
        <NativeSelectOption value="auto">Automático</NativeSelectOption>
        {swatches.map((swatch) => (
          <NativeSelectOption key={swatch.hex} value={swatch.hex}>
            {swatch.name}
          </NativeSelectOption>
        ))}
        <NativeSelectOption value="otro">Otro color…</NativeSelectOption>
      </NativeSelect>
      {mode === "otro" && value !== null ? (
        <HexColorInput idPrefix={idPrefix} value={value} onChange={onChange} error={error} compact />
      ) : error ? (
        <FieldError>{error}</FieldError>
      ) : null}
      <p id={helpId} className="text-[13px] text-muted-foreground">
        {help}
      </p>
      <ColorNotice notice={notice} />
    </div>
  );
}

/**
 * Paleta nativa + código hex. El texto puede estar a medias: solo actualiza `value` cuando es
 * un `#RRGGBB` válido; al salir del campo con un código no válido, muestra el error.
 */
function HexColorInput({
  idPrefix,
  value,
  onChange,
  error,
  compact = false,
}: {
  idPrefix: string;
  value: string;
  onChange: (hex: string) => void;
  error?: string | null;
  compact?: boolean;
}) {
  const [text, setText] = useState(value);
  const [textError, setTextError] = useState<string | null>(null);
  // Si `value` cambia desde fuera (paleta, muestra, descartar...), el texto lo sigue.
  const [previous, setPrevious] = useState(value);
  if (previous !== value) {
    setPrevious(value);
    if (normalizeHexColor(text) !== value) setText(value);
    setTextError(null);
  }

  const hexId = `${idPrefix}-hex`;
  const shownError = textError ?? error ?? null;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-3">
        <input
          type="color"
          aria-label="Elegir el color en la paleta"
          value={value.toLowerCase()}
          onChange={(e) => {
            const hex = e.target.value.toUpperCase();
            setText(hex);
            setTextError(null);
            onChange(hex);
          }}
          className="size-12 shrink-0 cursor-pointer rounded-md border-[1.5px] border-border-strong bg-card p-1 focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
        />
        <div className={cn("flex min-w-0 flex-col gap-1", compact ? "flex-1" : "w-40")}>
          <Label htmlFor={hexId} className="sr-only">
            Código del color
          </Label>
          <Input
            id={hexId}
            type="text"
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            maxLength={7}
            value={text}
            aria-invalid={shownError ? true : undefined}
            aria-describedby={shownError ? `${hexId}-error` : undefined}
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
            onBlur={() => setTextError(normalizeHexColor(text) ? null : SETTINGS_MESSAGES.colorInvalid)}
            className="font-mono uppercase"
          />
        </div>
      </div>
      {shownError ? <FieldError id={`${hexId}-error`}>{shownError}</FieldError> : null}
    </div>
  );
}

/** Aviso de ajuste de color. Siempre montado (vacío si no aplica) para que se anuncie al rellenarse. */
function ColorNotice({ notice }: { notice?: string | null }) {
  return (
    <p role="status" className="flex items-start gap-2 text-[13px] text-muted-foreground empty:sr-only">
      {notice ? (
        <>
          <InfoIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <span>{notice}</span>
        </>
      ) : null}
    </p>
  );
}
