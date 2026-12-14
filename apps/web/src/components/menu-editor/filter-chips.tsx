"use client";

import { DISH_FILTER_LABELS, DISH_FILTERS, type DishFilter } from "@/lib/menu-editor/filters";
import { cn } from "@/lib/utils";

/** Clases de una píldora de filtro o de categoría (44 px; la activa en `foreground`). */
export function chipClasses(active: boolean): string {
  return cn(
    "inline-flex h-11 shrink-0 cursor-pointer items-center gap-2 rounded-full border px-3.5 text-[15px] font-bold whitespace-nowrap transition-colors outline-none",
    "focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-offset-2",
    active ? "border-foreground bg-foreground text-background" : "bg-card text-foreground hover:bg-muted",
  );
}

export function chipCountClasses(active: boolean): string {
  return cn("text-[13px] font-bold tabular-nums", active ? "text-background" : "text-muted-foreground");
}

/**
 * Filtros de la carta (spec rediseno-v4 D12): Todos, Agotados, Sin foto y Sin traducir, con su
 * contador. Botones con `aria-pressed` (uno activo a la vez).
 */
export function FilterChips({
  value,
  counts,
  onChange,
  className,
}: {
  value: DishFilter;
  counts: Record<DishFilter, number>;
  onChange: (filter: DishFilter) => void;
  className?: string;
}) {
  return (
    <div
      role="group"
      aria-label="Filtrar platos"
      className={cn("flex gap-2 overflow-x-auto py-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden", className)}
    >
      {DISH_FILTERS.map((filter) => {
        const active = filter === value;
        return (
          <button
            key={filter}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(filter)}
            className={chipClasses(active)}
          >
            {DISH_FILTER_LABELS[filter]}
            <span className={chipCountClasses(active)}>
              {counts[filter]}
              <span className="sr-only">{counts[filter] === 1 ? " plato" : " platos"}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
