"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import type { AllergenOption } from "@/lib/menu-editor/types";
import { cn } from "@/lib/utils";

import { AllergenSelector } from "./allergen-selector";

/** «Gluten, Huevo (2)»; `null` si no hay ninguno. */
export function allergenSummary(options: readonly AllergenOption[], selected: readonly string[]): string {
  const labels = options.filter((o) => selected.includes(o.code)).map((o) => o.label);
  return labels.length === 0 ? "Alérgenos: ninguno" : `Alérgenos: ${labels.join(", ")} (${labels.length})`;
}

/**
 * Alérgenos de un plato en la revisión. En móvil van plegados con un resumen y «Editar
 * alérgenos» (empiezan desplegados si la IA sugirió alguno); desde 768 px siempre desplegados.
 * Los sugeridos llevan el distintivo «Sugerido por la IA» aunque se desmarquen.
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
  const [open, setOpen] = useState(suggested.length > 0);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2 md:hidden">
        <p className="min-w-0 flex-1 text-[13px] text-muted-foreground">{allergenSummary(options, selected)}</p>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-expanded={open}
          aria-controls={`${id}-lista`}
          onClick={() => setOpen((value) => !value)}
        >
          {open ? "Ocultar alérgenos" : "Editar alérgenos"}
        </Button>
      </div>
      <div id={`${id}-lista`} className={cn(!open && "max-md:hidden")}>
        <AllergenSelector id={id} options={options} selected={selected} suggested={suggested} onChange={onChange} />
      </div>
    </div>
  );
}
