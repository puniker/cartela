import { isAllergenCode } from "@cartela/shared/allergens";
import Image from "next/image";

import { AllergenIcon } from "@/components/allergens";
import { Badge } from "@/components/ui/badge";
import type { MenuTemplateId } from "@/lib/menu-colors";
import type { DishView, LocalizedText } from "@/lib/public-menu/view-model";
import { cn } from "@/lib/utils";

/** `lang` solo cuando el texto no está en el idioma de la carta (fallback a castellano). */
function langOf(text: LocalizedText): string | undefined {
  return text.isFallback ? text.lang : undefined;
}

/** Miniatura por plantilla: ancho de la columna (grid) y tamaño de la imagen. */
const PHOTO: Record<MenuTemplateId, { column: string; box: string }> = {
  clasica: { column: "data-photo:grid-cols-[minmax(0,1fr)_5rem]", box: "size-20 rounded-md" },
  moderna: { column: "data-photo:grid-cols-[minmax(0,1fr)_6rem]", box: "size-24 rounded-lg" },
  minimal: { column: "data-photo:grid-cols-[minmax(0,1fr)_4rem]", box: "size-16 rounded-md" },
};

/**
 * Contenido de un plato (el contenedor —Card o fila— lo pone la lista según la plantilla).
 * `data-dish` y `data-dish-photo` los usa `MenuEnhancements` para ocultar fotos rotas.
 */
export function DishCard({
  dish,
  allergensLabel,
  template,
  accentPrice = false,
}: {
  dish: DishView;
  allergensLabel: string;
  template: MenuTemplateId;
  /** El negocio ha elegido acento: el precio de Clásica y Minimal también lo usa (Moderna, siempre). */
  accentPrice?: boolean;
}) {
  const photo = PHOTO[template];

  return (
    <article
      data-dish=""
      data-photo={dish.imageUrl ? "" : undefined}
      className={cn("grid grid-cols-[minmax(0,1fr)] items-start gap-4", photo.column)}
    >
      <div className="min-w-0">
        <div className="flex items-baseline justify-between gap-3">
          <h3
            className={cn(
              "font-(family-name:--pm-font-heading) text-base font-semibold leading-snug [overflow-wrap:anywhere]",
              template === "clasica" && "text-lg",
            )}
            lang={langOf(dish.name)}
          >
            {dish.name.text}
          </h3>
          {template === "minimal" ? (
            // Línea de puntos entre nombre y precio (decorativa).
            <span aria-hidden="true" className="min-w-6 flex-1 self-end border-b border-dotted border-border mb-1.5" />
          ) : null}
          <p
            className={cn(
              "font-medium tabular-nums",
              dish.isMarketPrice ? "shrink text-end" : "shrink-0 whitespace-nowrap",
              (template === "moderna" || accentPrice) && "text-(--pm-accent-text)",
            )}
          >
            {dish.price}
          </p>
        </div>
        {dish.description ? (
          <p className="mt-1 max-w-[68ch] text-sm text-muted-foreground hyphens-auto" lang={langOf(dish.description)}>
            {dish.description.text}
          </p>
        ) : null}
        {/* Sin alérgenos marcados no se muestra nada (nunca "Sin alérgenos"). */}
        {dish.allergens.length > 0 ? (
          <ul className="mt-3 flex flex-wrap gap-1.5" aria-label={allergensLabel}>
            {dish.allergens.map((allergen) => (
              <li key={allergen.code}>
                <Badge variant="outline" className="h-7 gap-1.5 px-2 font-normal [&>svg]:size-4">
                  {isAllergenCode(allergen.code) ? <AllergenIcon code={allergen.code} /> : null}
                  <span lang={allergen.isFallback ? allergen.lang : undefined}>{allergen.label}</span>
                </Badge>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      {dish.imageUrl ? (
        <div data-dish-photo="" className={cn("overflow-hidden bg-muted", photo.box)}>
          {/* Decorativa: el nombre del plato está al lado. 96 px (miniatura mayor) → srcset 1x/2x. */}
          <Image src={dish.imageUrl} alt="" width={96} height={96} loading="lazy" className="size-full object-cover" />
        </div>
      ) : null}
    </article>
  );
}
