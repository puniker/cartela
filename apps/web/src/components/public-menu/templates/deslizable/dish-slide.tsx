import Image from "next/image";

import type { MenuTexts } from "@/lib/public-menu/menu-i18n";
import type { DishView, LocalizedText } from "@/lib/public-menu/view-model";
import { cn } from "@/lib/utils";

import { AllergenList } from "../../shared/allergen-list";
import { DishPrice } from "../../shared/dish-price";
import { langOf } from "../../shared/text-helpers";
import { nameScale, slideNumber } from "./deck";

/** Tamaño del nombre según su longitud (`nameScale`): grande y potente sin desbordar. */
const NAME_SIZE = {
  xl: "text-[2.75rem] sm:text-6xl",
  lg: "text-4xl sm:text-5xl",
  md: "text-3xl sm:text-4xl",
} as const;

/**
 * `sizes` de la foto a sangre: la pista ocupa el ancho de la pantalla hasta `max-w-lg` (32rem).
 * Exportado para la lista de comprobación de la plantilla.
 */
export const SLIDE_PHOTO_SIZES = "(min-width: 32rem) 32rem, 100vw";

/**
 * Ficha de un plato a pantalla completa (universal, sin estado). Dos versiones en el mismo HTML,
 * elegidas por `data-photo` en el `<article>` (`group`):
 * - con foto: la foto a sangre y el texto en blanco sobre un degradado negro (`.dz-body`,
 *   deslizable.css) que deja la zona del texto a ≥ 80 % de negro: ≥ 4.5:1 con cualquier foto;
 * - sin foto: ficha tipográfica sobre `card`, con el número de la ficha en el acento.
 * Si la foto no carga, `MenuEnhancements` oculta `[data-dish-photo]` y quita `data-photo`: la
 * ficha cae sola a la versión tipográfica.
 */
export function DishSlide({
  dish,
  category,
  current,
  total,
  texts,
  priority,
}: {
  dish: DishView;
  /** Nombre de la categoría (antetítulo de la ficha). */
  category: LocalizedText;
  /** Posición del plato en su categoría (1-based). */
  current: number;
  /** Platos de la categoría. */
  total: number;
  texts: Pick<MenuTexts, "allergens">;
  /** Primera ficha visible: su foto se pide con prioridad; el resto, en diferido. */
  priority: boolean;
}) {
  return (
    <article
      data-dish=""
      data-photo={dish.imageUrl ? "" : undefined}
      className="dz-card group relative h-full overflow-hidden rounded-[1.75rem] border bg-card text-card-foreground data-photo:border-transparent"
    >
      {dish.imageUrl ? (
        <div data-dish-photo="" className="absolute inset-0 bg-muted">
          {/* Decorativa: el nombre del plato va encima. */}
          <Image
            src={dish.imageUrl}
            alt=""
            fill
            sizes={SLIDE_PHOTO_SIZES}
            loading={priority ? "eager" : "lazy"}
            fetchPriority={priority ? "high" : undefined}
            draggable={false}
            className="object-cover"
          />
        </div>
      ) : null}

      <div className="dz-scroll relative flex h-full flex-col">
        {/* Número de la ficha (solo sin foto): detalle tipográfico en el acento del negocio. */}
        <p
          aria-hidden="true"
          className="shrink-0 px-6 pt-5 font-(family-name:--pm-font-heading) text-[7rem] leading-[0.85] font-black tracking-tighter text-(--pm-accent-text) tabular-nums group-data-photo:hidden"
        >
          {slideNumber(current)}
          <span className="ml-1 align-top text-2xl leading-none font-bold tracking-normal text-muted-foreground">
            /{slideNumber(total)}
          </span>
        </p>
        <div className="dz-body mt-auto px-6 pt-8 pb-6">
          <p
            lang={langOf(category)}
            className="text-xs font-semibold tracking-[0.18em] text-muted-foreground uppercase group-data-photo:text-white/85"
          >
            {category.text}
          </p>
          <h2
            lang={langOf(dish.name)}
            className={cn(
              "mt-2 font-(family-name:--pm-font-heading) leading-[1.02] font-extrabold tracking-tight text-balance hyphens-auto [overflow-wrap:break-word] group-data-photo:text-white",
              NAME_SIZE[nameScale(dish.name.text)],
            )}
          >
            {dish.name.text}
          </h2>
          {/* Detalle con el color del negocio (decorativo). */}
          <span
            aria-hidden="true"
            className="mt-4 block h-1.5 w-14 rounded-full bg-(--pm-primary) group-data-photo:hidden"
          />
          {dish.description ? (
            <p
              lang={langOf(dish.description)}
              className="mt-4 max-w-[38ch] text-base/relaxed text-muted-foreground hyphens-auto group-data-photo:text-white/90"
            >
              {dish.description.text}
            </p>
          ) : null}
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <DishPrice
              dish={dish}
              className="inline-flex min-h-11 items-center rounded-full border border-(--pm-primary-border) bg-(--pm-primary) px-5 py-1.5 text-xl font-semibold text-(--pm-on-primary) group-data-photo:border-transparent"
            />
          </div>
          <AllergenList
            allergens={dish.allergens}
            texts={texts}
            className="mt-4 group-data-photo:[&_[data-slot=badge]]:border-white/45 group-data-photo:[&_[data-slot=badge]]:text-white"
          />
        </div>
      </div>
    </article>
  );
}
