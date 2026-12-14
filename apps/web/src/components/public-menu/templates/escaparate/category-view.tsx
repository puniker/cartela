import Image from "next/image";
import { ChevronLeftIcon } from "lucide-react";

import type { MenuTexts } from "@/lib/public-menu/menu-i18n";
import type { CategoryView } from "@/lib/public-menu/view-model";
import { cn } from "@/lib/utils";

import { AllergyNotice } from "../../shared/allergy-notice";
import { dishCount, langOf } from "../../shared/text-helpers";
import { TONE_BLOCK } from "./category-card";
import { DishRow } from "./dish-row";
import { categoryCover, initialOf, type CardTone } from "./layout";
import { cardAnchorId, categoryViewId, viewTitleId } from "./navigation";

/** Clases comunes de los botones redondos de las vistas (≥ 44 px, foco visible). */
export const VIEW_BUTTON =
  "inline-flex h-11 items-center justify-center gap-1 rounded-full font-semibold outline-none focus-visible:ring-[3px] focus-visible:ring-ring";

/**
 * Categoría a pantalla completa (`#c-<id>`): barra con «Volver», cabecera con la foto de
 * portada (o el bloque de color de su tarjeta) y la lista de platos. Es un diálogo modal; el
 * estado lo llevan `:target` (sin JS) o `EscaparateNav`.
 */
export function CategoryViewDialog({
  category,
  tone,
  texts,
}: {
  category: CategoryView;
  tone: CardTone;
  texts: MenuTexts;
}) {
  const viewId = categoryViewId(category.id);
  const titleId = viewTitleId(viewId);
  const cover = categoryCover(category);
  const name = category.name;

  return (
    <div
      id={viewId}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      data-esc-view=""
      data-parent=""
      className="pm-esc-view pm-esc-cat fixed inset-0 z-40 flex-col overflow-y-auto overscroll-contain bg-background text-foreground shadow-2xl"
    >
      <div className="sticky top-0 z-10 border-b bg-background/95 pt-[env(safe-area-inset-top)] backdrop-blur-md">
        <div className="mx-auto grid h-14 max-w-2xl grid-cols-[auto_minmax(0,1fr)] items-center gap-2 px-2 sm:px-4">
          <a href={`#${cardAnchorId(category.id)}`} data-esc-close="" className={cn(VIEW_BUTTON, "pr-4 pl-2 hover:bg-muted")}>
            <ChevronLeftIcon aria-hidden="true" className="size-5" />
            {texts.back}
          </a>
          <p
            aria-hidden="true"
            lang={langOf(name)}
            className="pm-esc-bar-title truncate pr-2 font-(family-name:--pm-font-heading) text-base font-bold"
          >
            {name.text}
          </p>
        </div>
      </div>

      <div className="mx-auto w-full max-w-2xl px-4 pt-4 pb-[calc(2rem+env(safe-area-inset-bottom))] sm:px-6">
        <div
          data-dish=""
          data-photo={cover ? "" : undefined}
          className={cn(
            "group relative isolate flex min-h-40 overflow-hidden rounded-3xl border",
            TONE_BLOCK[tone],
            "data-photo:min-h-52 data-photo:border-transparent data-photo:text-white",
          )}
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-10 -right-2 font-(family-name:--pm-font-heading) text-[11rem] leading-none font-black opacity-15 select-none group-data-photo:hidden"
          >
            {initialOf(name.text)}
          </span>
          {cover ? (
            <div data-dish-photo="" className="absolute inset-0 -z-10 bg-muted">
              <Image src={cover} alt="" fill sizes="(min-width: 672px) 640px, calc(100vw - 2rem)" className="object-cover" />
              <div className="absolute inset-x-0 bottom-0 h-4/5 bg-linear-to-t from-black/85 from-10% via-black/60 via-55% to-transparent" />
            </div>
          ) : null}
          <div className="mt-auto flex min-w-0 flex-col gap-1 p-5">
            <h2
              id={titleId}
              tabIndex={-1}
              data-esc-title=""
              lang={langOf(name)}
              className="font-(family-name:--pm-font-heading) text-3xl leading-[1.1] font-extrabold tracking-tight outline-none [overflow-wrap:anywhere]"
            >
              {name.text}
            </h2>
            <p className="text-sm font-semibold">{dishCount(texts, category.dishes.length)}</p>
          </div>
        </div>

        <ul className="mt-5 flex flex-col gap-3">
          {category.dishes.map((dish) => (
            <DishRow key={dish.id} dish={dish} texts={texts} />
          ))}
        </ul>

        <AllergyNotice texts={texts} className="mt-8 rounded-2xl bg-card" />
      </div>
    </div>
  );
}
