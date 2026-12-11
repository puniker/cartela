import Image from "next/image";
import { ChevronLeftIcon, XIcon } from "lucide-react";

import type { MenuTexts } from "@/lib/public-menu/menu-i18n";
import type { DishView, LocalizedText } from "@/lib/public-menu/view-model";
import { cn } from "@/lib/utils";

import { AllergenList } from "../../shared/allergen-list";
import { DishPrice } from "../../shared/dish-price";
import { langOf } from "../../shared/text-helpers";
import { VIEW_BUTTON } from "./category-view";
import { initialOf } from "./layout";
import { categoryViewId, dishViewId, rowAnchorId, viewTitleId } from "./navigation";

/**
 * Ficha de un plato a pantalla completa (`#p-<id>`), encima de su categoría. Con foto: la foto
 * grande y una hoja que sube sobre ella con el nombre. Sin foto, o si no carga
 * (`data-dish-photo`, `MenuEnhancements`): cabecera tipográfica con el nombre en grande sobre
 * el color del negocio. Precio (también «Según mercado»), descripción y alérgenos completos.
 */
export function DishViewDialog({
  dish,
  categoryId,
  categoryName,
  texts,
}: {
  dish: DishView;
  /** Categoría del plato; `null` en la carta de una sola categoría (la ficha se abre desde la portada). */
  categoryId: string | null;
  categoryName: LocalizedText;
  texts: MenuTexts;
}) {
  const viewId = dishViewId(dish.id);
  const titleId = viewTitleId(viewId);
  const parent = categoryId ? categoryViewId(categoryId) : "";
  // Sin JS, «Cerrar» vuelve a la categoría o, con una sola, a la fila del plato en la portada.
  const closeHref = `#${categoryId ? parent : rowAnchorId(dish.id)}`;

  return (
    <div
      id={viewId}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      data-esc-view=""
      data-parent={parent}
      data-dish=""
      data-photo={dish.imageUrl ? "" : undefined}
      className="pm-esc-view pm-esc-dish group fixed inset-0 z-50 flex-col overflow-y-auto overscroll-contain bg-background text-foreground"
    >
      {/* Botón flotante: placa del color de la página, legible sobre foto y sobre el color del negocio. */}
      <div className="sticky top-0 z-20 h-0">
        <a
          href={closeHref}
          data-esc-close=""
          aria-label={texts.close}
          className={cn(
            VIEW_BUTTON,
            "absolute top-[calc(0.75rem+env(safe-area-inset-top))] left-3 size-11 bg-background text-foreground shadow-md ring-offset-2 ring-offset-background hover:bg-muted",
          )}
        >
          <XIcon aria-hidden="true" className="size-5" />
        </a>
      </div>

      <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col">
        {dish.imageUrl ? (
          <div data-dish-photo="" className="relative aspect-[4/3] max-h-[60dvh] w-full shrink-0 bg-muted md:mt-6 md:overflow-hidden md:rounded-3xl">
            <Image src={dish.imageUrl} alt="" fill sizes="(min-width: 768px) 768px, 100vw" className="object-cover" />
          </div>
        ) : null}

        {/* Cabecera tipográfica (sin foto). Decorativa: el título accesible es el <h2>. */}
        <div
          aria-hidden="true"
          className="relative isolate flex min-h-[38dvh] shrink-0 items-end overflow-hidden bg-(--pm-primary) px-6 pt-20 pb-12 text-(--pm-on-primary) group-data-photo:hidden md:mt-6 md:rounded-3xl"
        >
          <span className="pointer-events-none absolute -top-12 -right-4 -z-10 font-(family-name:--pm-font-heading) text-[14rem] leading-none font-black opacity-15 select-none">
            {initialOf(dish.name.text)}
          </span>
          <p
            lang={langOf(dish.name)}
            className="font-(family-name:--pm-font-heading) text-4xl leading-[1.05] font-extrabold tracking-tight [overflow-wrap:anywhere] sm:text-5xl"
          >
            {dish.name.text}
          </p>
        </div>

        <div className="relative -mt-6 flex flex-1 flex-col rounded-t-3xl bg-background px-5 pt-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:px-8 md:mt-0">
          <p lang={langOf(categoryName)} className="text-sm font-semibold text-muted-foreground">
            {categoryName.text}
          </p>
          <h2
            id={titleId}
            tabIndex={-1}
            data-esc-title=""
            lang={langOf(dish.name)}
            className="sr-only font-(family-name:--pm-font-heading) text-3xl leading-tight font-extrabold tracking-tight outline-none [overflow-wrap:anywhere] group-data-photo:not-sr-only group-data-photo:mt-1"
          >
            {dish.name.text}
          </h2>
          <DishPrice
            dish={dish}
            className={cn(
              "mt-2 font-extrabold text-(--pm-accent-text)",
              dish.isMarketPrice ? "text-xl" : "text-2xl",
            )}
          />
          {dish.description ? (
            <p lang={langOf(dish.description)} className="mt-4 text-base leading-relaxed hyphens-auto">
              {dish.description.text}
            </p>
          ) : null}

          {dish.allergens.length > 0 ? (
            <section aria-labelledby={`${viewId}-a`} className="mt-6 rounded-2xl border bg-card p-4 text-card-foreground">
              <h3 id={`${viewId}-a`} className="text-sm font-bold">
                {texts.allergens}
              </h3>
              <AllergenList allergens={dish.allergens} texts={texts} size="md" className="mt-3" />
            </section>
          ) : null}

          <div className="mt-auto pt-8">
            <a
              href={closeHref}
              data-esc-close=""
              className={cn(
                VIEW_BUTTON,
                "h-12 w-full border border-(--pm-primary-border) bg-(--pm-primary) text-(--pm-on-primary) ring-offset-2 ring-offset-background hover:opacity-90",
              )}
            >
              <ChevronLeftIcon aria-hidden="true" className="size-5" />
              {texts.back}
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
