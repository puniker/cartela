import Image from "next/image";

import type { MenuTexts } from "@/lib/public-menu/menu-i18n";
import type { DishView } from "@/lib/public-menu/view-model";
import { cn } from "@/lib/utils";

import { AllergenList } from "../../shared/allergen-list";
import { DishPrice } from "../../shared/dish-price";
import { langOf } from "../../shared/text-helpers";
import { dishViewId, rowAnchorId } from "./navigation";

/**
 * Plato en la lista de una categoría: foto pequeña si la hay, nombre, precio, descripción
 * recortada y alérgenos compactos (icono + texto). Toda la fila abre la ficha: el enlace va en
 * el nombre (nombre accesible = nombre del plato) y su `::after` cubre la fila.
 * `data-dish`/`data-dish-photo`: si la foto no carga, `MenuEnhancements` la quita.
 */
export function DishRow({
  dish,
  texts,
  anchored = false,
}: {
  dish: DishView;
  texts: Pick<MenuTexts, "allergens">;
  /** Lleva el ancla `r-<id>` (carta de una sola categoría: destino de «Cerrar» sin JS). */
  anchored?: boolean;
}) {
  return (
    <li>
      <article
        id={anchored ? rowAnchorId(dish.id) : undefined}
        data-dish=""
        data-photo={dish.imageUrl ? "" : undefined}
        className="pm-esc-press relative flex gap-3.5 rounded-2xl border bg-card p-3 text-card-foreground shadow-xs has-[a:focus-visible]:ring-[3px] has-[a:focus-visible]:ring-ring"
      >
        {dish.imageUrl ? (
          <div data-dish-photo="" className="size-22 shrink-0 overflow-hidden rounded-xl bg-muted">
            {/* Decorativa: el nombre del plato está al lado. 88 px → srcset 1x/2x. */}
            <Image src={dish.imageUrl} alt="" width={88} height={88} loading="lazy" className="size-full object-cover" />
          </div>
        ) : null}
        <div className="flex min-w-0 flex-1 flex-col justify-center py-0.5">
          <div className="flex items-start justify-between gap-3">
            <h3
              lang={langOf(dish.name)}
              className="font-(family-name:--pm-font-heading) text-base leading-snug font-bold [overflow-wrap:anywhere]"
            >
              <a
                href={`#${dishViewId(dish.id)}`}
                className="outline-none after:absolute after:inset-0 after:rounded-2xl after:content-['']"
              >
                {dish.name.text}
              </a>
            </h3>
            <DishPrice
              dish={dish}
              className={cn(
                "leading-snug font-bold text-(--pm-accent-text)",
                // «Según mercado» puede partir línea sin comerse el nombre.
                dish.isMarketPrice ? "max-w-[40%] text-sm" : "text-base",
              )}
            />
          </div>
          {dish.description ? (
            <p lang={langOf(dish.description)} className="mt-1 line-clamp-2 text-sm text-muted-foreground hyphens-auto">
              {dish.description.text}
            </p>
          ) : null}
          <AllergenList allergens={dish.allergens} texts={texts} size="sm" className="mt-2.5" />
        </div>
      </article>
    </li>
  );
}
