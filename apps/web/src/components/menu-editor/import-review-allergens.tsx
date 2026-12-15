"use client";

import { AllergenIcon } from "@/components/allergens/allergen-icon";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { AllergenOption } from "@/lib/menu-editor/types";
import { cn } from "@/lib/utils";

/**
 * Línea de texto con los alérgenos marcados («Gluten, Lácteos (sugeridos por la IA: Gluten)»).
 * Es el texto que acompaña a los iconos (regla 7), también donde no hay hover.
 */
export function allergenSummary(
  options: readonly AllergenOption[],
  selected: readonly string[],
  suggested: readonly string[] = [],
): string {
  const marked = options.filter((o) => selected.includes(o.code));
  if (marked.length === 0) return "Sin alérgenos marcados";
  const names = marked.map((o) => o.label).join(", ");
  const fromAi = marked.filter((o) => suggested.includes(o.code)).map((o) => o.label);
  if (fromAi.length === 0) return names;
  const word = fromAi.length === 1 ? "sugerido" : "sugeridos";
  return `${names} (${word} por la IA: ${fromAi.join(", ")})`;
}

/**
 * Alérgenos de un plato en la revisión: los 14 como botones de solo icono (toggle de 44 px, en
 * una o dos líneas), con tooltip al pasar el ratón o enfocar, `aria-label` con el nombre y
 * `aria-pressed`. Debajo, el texto con los marcados y cuáles sugirió la IA. Los sugeridos
 * empiezan marcados.
 */
export function ImportReviewAllergens({
  id,
  options,
  selected,
  suggested,
  onChange,
}: {
  id: string;
  options: readonly AllergenOption[];
  selected: readonly string[];
  suggested: readonly string[];
  onChange: (codes: string[]) => void;
}) {
  const set = new Set(selected);

  function toggle(code: string) {
    const next = new Set(selected);
    if (next.has(code)) next.delete(code);
    else next.add(code);
    onChange(options.map((o) => o.code).filter((c) => next.has(c)));
  }

  return (
    <div className="flex flex-col gap-2">
      <div id={id} role="group" aria-label="Alérgenos que lleva el plato" className="flex flex-wrap gap-2">
        {options.map((option) => {
          const pressed = set.has(option.code);
          return (
            <Tooltip key={option.code}>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  id={`${id}-${option.code}`}
                  aria-label={option.label}
                  aria-pressed={pressed}
                  onClick={() => toggle(option.code)}
                  className={cn(
                    "flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-md outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60",
                    pressed ? "border-2 border-primary bg-primary text-primary-foreground" : "border bg-card text-foreground hover:bg-muted",
                  )}
                >
                  <AllergenIcon code={option.code} className="size-5" />
                </button>
              </TooltipTrigger>
              <TooltipContent>{option.label}</TooltipContent>
            </Tooltip>
          );
        })}
      </div>
      <p id={`${id}-resumen`} aria-live="polite" className="text-[13px] text-muted-foreground">
        {allergenSummary(options, selected, suggested)}
      </p>
    </div>
  );
}
