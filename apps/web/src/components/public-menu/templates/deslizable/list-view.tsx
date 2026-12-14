import { GalleryHorizontalIcon, MapPinIcon } from "lucide-react";
import Image from "next/image";

import type { AppLanguage } from "@cartela/shared/languages";

import type { MenuTexts } from "@/lib/public-menu/menu-i18n";
import type { DishView, MenuView } from "@/lib/public-menu/view-model";

import { AllergenList } from "../../shared/allergen-list";
import { AllergyNotice } from "../../shared/allergy-notice";
import { DishPrice } from "../../shared/dish-price";
import { MENU_ROOT_ID } from "../../shared/menu-root";
import { PoweredBy } from "../../shared/powered-by";
import { dishCount, langOf } from "../../shared/text-helpers";
import { UntranslatedNote } from "../../shared/untranslated-note";

/** Fila de un plato en la lista (miniatura opcional; si no carga, `MenuEnhancements` la oculta). */
function ListDish({ dish, texts }: { dish: DishView; texts: Pick<MenuTexts, "allergens"> }) {
  return (
    <article
      data-dish=""
      data-photo={dish.imageUrl ? "" : undefined}
      className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 data-photo:grid-cols-[minmax(0,1fr)_4.5rem]"
    >
      <div className="min-w-0">
        <div className="flex items-baseline justify-between gap-3">
          <h4
            lang={langOf(dish.name)}
            className="font-(family-name:--pm-font-heading) text-lg leading-snug font-semibold [overflow-wrap:anywhere]"
          >
            {dish.name.text}
          </h4>
          <DishPrice dish={dish} className="text-base font-semibold text-(--pm-accent-text)" />
        </div>
        {dish.description ? (
          <p lang={langOf(dish.description)} className="mt-1 text-sm text-muted-foreground hyphens-auto">
            {dish.description.text}
          </p>
        ) : null}
        <AllergenList allergens={dish.allergens} texts={texts} size="sm" className="mt-3" />
      </div>
      {dish.imageUrl ? (
        <div data-dish-photo="" className="size-18 overflow-hidden rounded-xl bg-muted">
          {/* Decorativa; diferida: la lista está oculta (display: none) hasta que se abre. */}
          <Image src={dish.imageUrl} alt="" width={72} height={72} loading="lazy" className="size-full object-cover" />
        </div>
      ) : null}
    </article>
  );
}

/**
 * Vista «Ver en lista»: toda la carta en una lista vertical, para quien no quiera deslizar.
 * Es un diálogo a pantalla completa (`#lista`): sin JS se abre con `:target` y se cierra con el
 * enlace a `#carta`; `ListDialog` añade historial, foco atrapado, Escape y fondo `inert`.
 * Va fuera del contenedor que se vuelve `inert`.
 */
export function ListView({
  id,
  title,
  lang,
  location,
  view,
  texts,
}: {
  id: string;
  title: string;
  lang: AppLanguage;
  location: string | null;
  view: MenuView;
  texts: MenuTexts;
}) {
  const titleId = `${id}-h`;
  return (
    <div
      id={id}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="dz-list fixed inset-0 z-50 flex-col bg-background text-foreground"
    >
      <div className="border-b">
        <div className="mx-auto flex w-full max-w-lg items-center gap-3 px-4 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2">
          <h2
            id={titleId}
            tabIndex={-1}
            data-dz-list-title=""
            className="min-w-0 flex-1 font-(family-name:--pm-font-heading) text-xl font-bold tracking-tight outline-none [overflow-wrap:anywhere]"
          >
            {title}
          </h2>
          {/* Vuelve a las fichas. Sin JS, el ancla a la raíz (`#carta`) deja de apuntar a la lista. */}
          <a
            href={`#${MENU_ROOT_ID}`}
            data-dz-list-close=""
            className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full border border-(--pm-primary-border) bg-(--pm-primary) px-4 text-sm font-semibold whitespace-nowrap text-(--pm-on-primary) outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
          >
            <GalleryHorizontalIcon aria-hidden="true" className="size-4" />
            {texts.cardsView}
          </a>
        </div>
      </div>

      <div data-dz-list-scroll="" className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto max-w-lg px-4 pb-[calc(2rem+env(safe-area-inset-bottom))]">
          <UntranslatedNote view={view} lang={lang} texts={texts} className="pt-4" />
          {view.categories.map((category, index) => {
            const headingId = `${id}-${category.anchorId}`;
            return (
              <section key={category.id} aria-labelledby={headingId} data-dz-list-cat={index} className="pt-6">
                <div className="sticky top-0 z-10 -mx-4 flex items-baseline justify-between gap-3 border-b bg-background px-4 py-3">
                  <h3
                    id={headingId}
                    lang={langOf(category.name)}
                    className="font-(family-name:--pm-font-heading) text-2xl font-extrabold tracking-tight [overflow-wrap:anywhere]"
                  >
                    {category.name.text}
                  </h3>
                  <p className="shrink-0 text-sm text-muted-foreground">{dishCount(texts, category.dishes.length)}</p>
                </div>
                <ul className="divide-y">
                  {category.dishes.map((dish) => (
                    <li key={dish.id} className="py-4">
                      <ListDish dish={dish} texts={texts} />
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
          <footer className="mt-8 flex flex-col items-center gap-3 text-center">
            <AllergyNotice texts={texts} className="w-full" />
            {location ? (
              <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                <MapPinIcon aria-hidden="true" className="size-4 shrink-0" />
                <span>{location}</span>
              </p>
            ) : null}
            <PoweredBy texts={texts} />
          </footer>
        </div>
      </div>
    </div>
  );
}
