"use client";

import type { MenuFont } from "@cartela/shared/business";

import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { autoFontLine, FONT_CLASSES, FONT_OPTIONS, shownFont } from "@/lib/design/draft";
import type { MenuTemplateId } from "@/lib/public-menu/template";
import { cn } from "@/lib/utils";

const HELP_ID = "diseno-letra-ayuda";
const ERROR_ID = "diseno-letra-error";

/**
 * «Letra de los títulos» (Pencil, «Diseño de la carta»; spec rediseno-v4 D7): Clásica, Moderna
 * y Redondeada, cada una con «Croquetas» en su letra. Radios nativos (flechas para moverse).
 * En automático (`null`) se marca la de la plantilla, sin guardarla; elegir otra la fija y
 * «Usar la de la plantilla» vuelve a automático.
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
  /** Plantilla del borrador: da la letra en automático. */
  template: MenuTemplateId;
  templateName: string;
  /** Id del título de la tarjeta (nombre accesible del grupo). */
  labelledBy: string;
  error?: string | null;
}) {
  const shown = shownFont(value, template);

  return (
    <div className="flex flex-col gap-3">
      <div
        role="radiogroup"
        aria-labelledby={labelledBy}
        aria-describedby={error ? `${HELP_ID} ${ERROR_ID}` : HELP_ID}
        aria-invalid={error ? true : undefined}
        className="grid gap-2 sm:grid-cols-3 sm:gap-3"
      >
        {FONT_OPTIONS.map((option) => {
          const selected = option.value === shown;
          return (
            <label
              key={option.value}
              className={cn(
                "flex min-h-11 min-w-0 cursor-pointer items-baseline justify-between gap-3 rounded-[14px] border bg-card px-4 py-3 sm:flex-col sm:items-start sm:justify-start sm:gap-1 sm:p-4",
                "has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring has-[:focus-visible]:ring-offset-2",
                selected ? "border-2 border-primary bg-primary-soft px-[15px] py-[11px] sm:p-[15px]" : "hover:border-border-strong",
              )}
            >
              <input
                type="radio"
                name="diseno-letra"
                value={option.value}
                checked={selected}
                onChange={() => onChange(option.value)}
                className="sr-only"
              />
              <span
                aria-hidden="true"
                className={cn(
                  "truncate text-2xl leading-tight sm:text-xl xl:text-2xl",
                  option.value === "rounded" ? "font-extrabold" : "font-semibold",
                  FONT_CLASSES[option.value],
                )}
              >
                Croquetas
              </span>
              <span className={cn("text-[13px] font-bold", selected ? "text-on-primary-soft" : "text-muted-foreground")}>
                {option.name}
              </span>
            </label>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <p id={HELP_ID} className="text-[13px] text-muted-foreground">
          {value === null ? autoFontLine(template, templateName) : "La has elegido tú; no cambia al cambiar de plantilla."}
        </p>
        {value !== null ? (
          <Button type="button" variant="link" size="xs" className="h-11 px-0 md:h-8" onClick={() => onChange(null)}>
            Usar la de la plantilla
          </Button>
        ) : null}
      </div>
      {error ? <FieldError id={ERROR_ID}>{error}</FieldError> : null}
    </div>
  );
}
