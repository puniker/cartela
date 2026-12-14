import { AllergenIcon } from "@/components/allergens";
import { cn } from "@/lib/utils";

import type { SampleDishTranslation } from "./sample-dish";

/** Código del idioma («ES», «EN»…) con el nombre del idioma para lectores de pantalla. */
export function LanguageCode({ dish }: { dish: SampleDishTranslation }) {
  return (
    <>
      {dish.code}
      <span className="sr-only" lang="es">
        {" "}
        ({dish.languageName.toLowerCase()})
      </span>
    </>
  );
}

/** Alérgeno del plato de muestra: icono + texto, como en la carta (nunca solo icono). */
export function SampleAllergenChip({ label, className }: { label: string; className?: string }) {
  return (
    <p
      className={cn(
        "inline-flex h-[26px] w-fit items-center gap-[5px] rounded-full border border-foreground/20 pr-[9px] pl-[7px] text-[12.5px] font-semibold text-foreground",
        className,
      )}
    >
      <AllergenIcon code="fish" className="size-3.5 shrink-0" />
      {label}
    </p>
  );
}
