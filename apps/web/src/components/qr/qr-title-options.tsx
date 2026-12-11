"use client";

import { QR_TITLE_MAX_LENGTH, QR_TITLE_POSITIONS, type QrDesign } from "@cartela/shared/qr";

import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  QR_TITLE_COUNTER_WARNING,
  QR_TITLE_POSITION_LABELS,
  QR_TITLE_SUGGESTIONS,
  clampQrTitle,
  isQrTitleMissing,
  qrTitleLength,
  withTitlePosition,
} from "@/lib/qr-design/editor-state";
import { cn } from "@/lib/utils";

import { QrRadioCards } from "./qr-radio-card";

const TITLE_MISSING_MESSAGE = "Escribe el título o elige «Sin título».";

/** Grupo «Título» del editor (ux §3.3). */
export function QrTitleOptions({
  design,
  onChange,
  serverError,
}: {
  design: QrDesign;
  onChange: (next: QrDesign) => void;
  /** Error de la API para `title_text`. */
  serverError?: string | null;
}) {
  const visible = design.title_position !== "none";
  const missing = isQrTitleMissing(design);
  const error = missing ? TITLE_MISSING_MESSAGE : (serverError ?? null);
  const length = qrTitleLength(design.title_text);

  return (
    <FieldSet className="min-w-0 gap-4">
      <FieldLegend className="mb-0 text-base font-semibold">Título</FieldLegend>
      <QrRadioCards
        id="qr-titulo-posicion"
        title="Posición"
        className="grid-cols-3"
        value={design.title_position}
        onChange={(position) => onChange(withTitlePosition(design, position))}
        options={QR_TITLE_POSITIONS.map((position) => ({ value: position, label: QR_TITLE_POSITION_LABELS[position] }))}
      />

      {visible ? (
        <>
          <Field data-invalid={error ? true : undefined} className="gap-2">
            <FieldLabel htmlFor="qr-titulo-texto">Texto del título</FieldLabel>
            <Input
              id="qr-titulo-texto"
              value={design.title_text}
              autoComplete="off"
              aria-invalid={error ? true : undefined}
              aria-describedby={`qr-titulo-ayuda${error ? " qr-titulo-error" : ""}`}
              onChange={(e) => onChange({ ...design, title_text: clampQrTitle(e.target.value) })}
            />
            <div className="flex items-start justify-between gap-3">
              <FieldDescription id="qr-titulo-ayuda">
                Hasta {QR_TITLE_MAX_LENGTH} caracteres. No se traduce: escríbelo como quieras que se lea.
              </FieldDescription>
              <span
                aria-hidden="true"
                className={cn(
                  "shrink-0 text-sm tabular-nums",
                  length >= QR_TITLE_COUNTER_WARNING ? "text-warning" : "text-muted-foreground",
                )}
              >
                {length}/{QR_TITLE_MAX_LENGTH}
              </span>
            </div>
            {error ? <FieldError id="qr-titulo-error">{error}</FieldError> : null}
          </Field>

          <div className="flex flex-col gap-2">
            <p id="qr-titulo-sugerencias" className="text-sm font-medium">
              Sugerencias
            </p>
            <div role="group" aria-labelledby="qr-titulo-sugerencias" className="flex flex-wrap gap-2">
              {QR_TITLE_SUGGESTIONS.map((suggestion) => (
                <Button
                  key={suggestion}
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onChange({ ...design, title_text: suggestion })}
                >
                  {suggestion}
                </Button>
              ))}
            </div>
          </div>
        </>
      ) : null}
    </FieldSet>
  );
}
