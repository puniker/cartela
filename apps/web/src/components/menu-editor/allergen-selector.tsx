"use client";

import { CheckIcon, SparklesIcon } from "lucide-react";

import { AllergenIcon } from "@/components/allergens/allergen-icon";
import { Badge } from "@/components/ui/badge";
import { allergenCountLabel } from "@/lib/menu-editor/dish-form";
import { SUGGESTED_BADGE, suggestedLabel } from "@/lib/menu-editor/import-messages";
import type { AllergenOption } from "@/lib/menu-editor/types";
import { cn } from "@/lib/utils";

/**
 * Selector de alérgenos («Chip alérgeno» de «02 · Sistema», diseño eVTMn): rejilla de los 14
 * con icono + texto fijo en castellano (tabla `allergens`). Cada uno es una casilla nativa
 * (`name="allergens"`, `value=<código>`) dentro de su etiqueta; marcada, borde y icono en
 * `primary` y una marca de verificación (el estado no depende solo del color).
 */
export function AllergenSelector({
  id,
  options,
  selected,
  onChange,
  error,
  suggested,
}: {
  id: string;
  options: readonly AllergenOption[];
  selected: readonly string[];
  onChange: (codes: string[]) => void;
  error?: string;
  /**
   * Códigos que sugirió la IA (importar desde foto): su chip lleva el distintivo «Sugerido por la
   * IA» aunque se desmarque. Los marcados a mano no lo llevan.
   */
  suggested?: readonly string[];
}) {
  const set = new Set(selected);
  const suggestedSet = new Set(suggested ?? []);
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
      aria-describedby={`${id}-resumen${error ? ` ${id}-error` : ""}`}
      aria-invalid={error ? true : undefined}
      className="flex min-w-0 flex-col gap-3 outline-none"
    >
      <legend className="sr-only">Alérgenos que lleva el plato</legend>
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-3">
        {options.map((option) => {
          const checked = set.has(option.code);
          const inputId = `${id}-${option.code}`;
          const isSuggested = suggestedSet.has(option.code);
          return (
            <label
              key={option.code}
              htmlFor={inputId}
              className={cn(
                "relative flex min-h-12 cursor-pointer items-center gap-2.5 rounded-md bg-card px-2 py-1.5 transition-colors",
                "has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring has-[:focus-visible]:ring-offset-2",
                checked ? "border-2 border-primary px-[7px]" : "border hover:bg-muted",
              )}
            >
              <input
                id={inputId}
                type="checkbox"
                name="allergens"
                value={option.code}
                checked={checked}
                onChange={(e) => toggle(option.code, e.target.checked)}
                aria-label={isSuggested ? suggestedLabel(option.label) : undefined}
                className="peer sr-only"
              />
              <span
                aria-hidden="true"
                className={cn(
                  "flex size-8 shrink-0 items-center justify-center rounded-full",
                  checked ? "bg-primary text-primary-foreground" : "bg-muted text-foreground",
                )}
              >
                <AllergenIcon code={option.code} className="size-4.5" />
              </span>
              <span className="flex min-w-0 flex-1 flex-col items-start gap-1">
                <span className={cn("text-[15px] leading-tight", checked ? "font-bold text-primary" : "")}>
                  {option.label}
                </span>
                {isSuggested ? (
                  <Badge variant="info" aria-hidden="true" className="h-5 px-2 text-[11px]">
                    <SparklesIcon />
                    {SUGGESTED_BADGE}
                  </Badge>
                ) : null}
              </span>
              {checked ? <CheckIcon aria-hidden="true" className="mr-1 size-4.5 shrink-0 text-primary" /> : null}
            </label>
          );
        })}
      </div>
      <p id={`${id}-resumen`} className="sr-only" aria-live="polite">
        {allergenCountLabel(count)}
      </p>
      {error ? (
        <p id={`${id}-error`} className="text-[13px] font-semibold text-destructive">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
