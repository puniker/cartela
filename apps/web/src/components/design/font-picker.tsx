"use client";

import type { MenuFont } from "@cartela/shared/business";

import { FieldError } from "@/components/ui/field";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  autoFontLine,
  FONT_CLASSES,
  FONT_OPTIONS,
  fontChoiceOf,
  fontFromChoice,
} from "@/lib/design/draft";
import type { MenuTemplateId } from "@/lib/menu-colors";
import { TEMPLATE_HEADING_FONT } from "@/lib/public-menu/template";
import { cn } from "@/lib/utils";

const HELP_ID = "diseno-tipografia-ayuda";
const ERROR_ID = "diseno-tipografia-error";

/**
 * Tipografía de los títulos de la carta (specs/diseno-carta/spec.md §9.5): RadioGroup de shadcn
 * (flechas para moverse) con una tarjeta por opción y la muestra en su fuente.
 */
export function FontPicker({
  value,
  onChange,
  template,
  templateName,
  labelledBy,
  error,
}: {
  value: MenuFont | null;
  onChange: (font: MenuFont | null) => void;
  /** Plantilla del borrador: da la fuente de «Según la plantilla». */
  template: MenuTemplateId;
  templateName: string;
  /** Id del título de la tarjeta (nombre accesible del grupo). */
  labelledBy: string;
  error?: string | null;
}) {
  const choice = fontChoiceOf(value);

  return (
    <div className="flex flex-col gap-3">
      <RadioGroup
        value={choice}
        onValueChange={(next) => onChange(fontFromChoice(next))}
        aria-labelledby={labelledBy}
        aria-describedby={error ? `${HELP_ID} ${ERROR_ID}` : HELP_ID}
        aria-invalid={error ? true : undefined}
        className="grid grid-cols-1 gap-3 sm:grid-cols-2"
      >
        {FONT_OPTIONS.map((option) => {
          const id = `diseno-fuente-${option.value}`;
          const selected = option.value === choice;
          const font = option.value === "auto" ? TEMPLATE_HEADING_FONT[template] : option.value;
          return (
            <Label
              key={option.value}
              htmlFor={id}
              className={cn(
                "min-h-11 cursor-pointer items-start gap-3 rounded-lg border p-3 leading-normal font-normal select-auto has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring",
                selected ? "border-primary bg-accent ring-1 ring-primary" : "hover:bg-accent/50",
              )}
            >
              <RadioGroupItem id={id} value={option.value} className="mt-0.5" />
              <span className="flex min-w-0 flex-col gap-1">
                <span className="font-sans text-sm font-medium">{option.name}</span>
                <span aria-hidden="true" className={cn("text-lg leading-snug font-semibold", FONT_CLASSES[font])}>
                  Croquetas caseras
                </span>
                <span className="text-sm text-muted-foreground">
                  {option.value === "auto" ? autoFontLine(template, templateName) : option.line}
                </span>
              </span>
            </Label>
          );
        })}
      </RadioGroup>
      <p id={HELP_ID} className="text-sm text-muted-foreground">
        El resto del texto (descripciones, precios y alérgenos) no cambia, para que se lea bien.
      </p>
      {error ? <FieldError id={ERROR_ID}>{error}</FieldError> : null}
    </div>
  );
}
