import { isAllergenCode } from "@cartela/shared/allergens";

import { AllergenIcon } from "@/components/allergens";
import type { MenuTexts } from "@/lib/public-menu/menu-i18n";
import type { AllergenView } from "@/lib/public-menu/view-model";
import { cn } from "@/lib/utils";

import { langOf } from "./text-helpers";

/** Chip «Alérgeno carta» del diseño (SpnUX): 26 px en la lista, 24 px en tarjetas estrechas y 32 px en las fichas. */
const SIZE = {
  xs: "h-6 gap-1 pr-1.5 pl-[5px] text-xs [&>svg]:size-[13px]",
  sm: "h-[26px] gap-[5px] pr-[9px] pl-[7px] text-[12.5px] [&>svg]:size-3.5",
  md: "h-8 gap-1.5 pr-2.5 pl-2 text-sm [&>svg]:size-4",
} as const;

/**
 * Alérgenos de un plato: icono + texto fijo en el idioma (nunca solo icono), con `lang` en los
 * que caen a castellano. Sin alérgenos no pinta nada (nunca «Sin alérgenos»). Los chips toman el
 * color del texto que los rodea (`currentColor`): así sirven sobre la página clara, sobre la
 * oscura de Noche y apagados en un plato agotado.
 */
export function AllergenList({
  allergens,
  texts,
  size = "sm",
  className,
}: {
  allergens: readonly AllergenView[];
  texts: Pick<MenuTexts, "allergens">;
  size?: "xs" | "sm" | "md";
  className?: string;
}) {
  if (allergens.length === 0) return null;
  return (
    <ul className={cn("flex flex-wrap gap-1.5", className)} aria-label={texts.allergens}>
      {allergens.map((allergen) => (
        <li
          key={allergen.code}
          className={cn(
            "inline-flex items-center rounded-full border border-current/25 leading-none font-semibold",
            SIZE[size],
          )}
        >
          {isAllergenCode(allergen.code) ? <AllergenIcon code={allergen.code} /> : null}
          <span lang={langOf(allergen)}>{allergen.label}</span>
        </li>
      ))}
    </ul>
  );
}
