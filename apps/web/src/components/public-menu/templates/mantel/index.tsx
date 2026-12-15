import type { AppLanguage } from "@cartela/shared/languages";
import Image from "next/image";

import type { MenuTexts } from "@/lib/public-menu/menu-i18n";
import type { CategoryView, DishView } from "@/lib/public-menu/view-model";
import { cn } from "@/lib/utils";

import { AllergenList } from "../../shared/allergen-list";
import { BusinessMark } from "../../shared/business-mark";
import { DishPrice } from "../../shared/dish-price";
import { EmptyMenu } from "../../shared/empty-menu";
import { LanguagePill, LanguageSheet } from "../../shared/language-sheet";
import { MadeWithCartela } from "../../shared/made-with-cartela";
import { MenuFooter } from "../../shared/menu-footer";
import { MenuRoot } from "../../shared/menu-root";
import { SoldOutBadge } from "../../shared/sold-out-badge";
import { dishCount, langOf } from "../../shared/text-helpers";
import { UntranslatedItem } from "../../shared/untranslated-item";
import { UntranslatedNote } from "../../shared/untranslated-note";
import type { MenuTemplateProps } from "../types";
import manifest from "./manifest";

/*
 * Mantel (diseño ecEiO / gl1GR / xmNco): cabecera con la marca del local y el selector de idioma,
 * pestañas de categoría fijas (sustituyen el contenido: `MenuEnhancements` muestra solo la elegida;
 * sin JS son anclas y se ven todas), una sección a la vez con platos en lista, puntos guía hasta el precio y foto pequeña a la derecha. La hoja
 * de idiomas es una vista `sheet` (shared/menu-views.ts). Sin islas propias: universal.
 */

function Dish({ dish, lang, texts }: { dish: DishView; lang: AppLanguage; texts: MenuTexts }) {
  return (
    // `data-dish`/`data-dish-photo`: MenuEnhancements oculta las fotos rotas (spec §3.3.4).
    <article data-dish="" data-photo={dish.imageUrl ? "" : undefined} className="flex items-start gap-3.5">
      <div className={cn("flex min-w-0 flex-1 flex-col gap-1.5", dish.soldOut ? "text-muted-foreground" : "text-foreground")}>
        <div className="flex items-end gap-2">
          <h3
            lang={langOf(dish.name)}
            className="min-w-0 font-(family-name:--pm-font-heading) text-lg leading-snug font-semibold [overflow-wrap:anywhere]"
          >
            {dish.name.text}
          </h3>
          {/* Puntos guía hasta el precio (decorativos). */}
          <span aria-hidden="true" className="mb-[0.4rem] min-w-3 flex-1 border-b-[1.5px] border-dotted border-current/40" />
          <DishPrice dish={dish} className="text-base leading-snug font-bold" />
        </div>
        {dish.soldOut ? <SoldOutBadge texts={texts} /> : null}
        <UntranslatedItem dish={dish} lang={lang} texts={texts} />
        {dish.description ? (
          <p lang={langOf(dish.description)} className="max-w-[68ch] text-[14.5px] leading-[21px] text-muted-foreground hyphens-auto">
            {dish.description.text}
          </p>
        ) : null}
        <AllergenList allergens={dish.allergens} texts={texts} className="mt-0.5" />
      </div>
      {dish.imageUrl ? (
        <div
          data-dish-photo=""
          className={cn("size-[84px] shrink-0 overflow-hidden rounded-xl bg-muted", dish.soldOut && "opacity-45")}
        >
          {/* Decorativa: el nombre del plato está al lado. 84 px → srcset 1x/2x. */}
          <Image src={dish.imageUrl} alt="" width={84} height={84} sizes="84px" loading="lazy" className="size-full object-cover" />
        </div>
      ) : null}
    </article>
  );
}

function Section({
  category,
  lang,
  texts,
  hidden,
}: {
  category: CategoryView;
  lang: AppLanguage;
  texts: MenuTexts;
  hidden: boolean;
}) {
  const titleId = `${category.anchorId}-h`;
  return (
    <section id={category.anchorId} aria-labelledby={titleId} hidden={hidden} data-tab-section="" className="pt-6">
      <div className="flex items-end justify-between gap-3 pb-2">
        <h2
          id={titleId}
          lang={langOf(category.name)}
          className="min-w-0 font-(family-name:--pm-font-heading) text-[26px] leading-tight font-semibold tracking-tight [overflow-wrap:anywhere]"
        >
          {category.name.text}
        </h2>
        <p className="shrink-0 pb-1 text-[13px] text-muted-foreground">{dishCount(texts, category.dishes.length, category.kind)}</p>
      </div>
      <ul className="divide-y">
        {category.dishes.map((dish) => (
          <li key={dish.id} className="py-4">
            <Dish dish={dish} lang={lang} texts={texts} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Pestañas de categoría fijas arriba (anclas). No se muestran con una sola categoría. */
function CategoryTabs({ categories, label }: { categories: readonly CategoryView[]; label: string }) {
  if (categories.length < 2) return null;
  return (
    <nav aria-label={label} className="pm-nav sticky top-0 z-20 border-b bg-background/95 backdrop-blur-sm">
      <ul data-menu-nav="" data-menu-tabs="" className="pm-scroll-x pm-fade-end mx-auto flex max-w-2xl gap-[22px] px-5">
        {categories.map((category, index) => (
          <li key={category.id} className="shrink-0 last:pr-6">
            <a
              href={`#${category.anchorId}`}
              lang={langOf(category.name)}
              aria-current={index === 0 ? "true" : undefined}
              className={cn(
                "-mb-px flex h-12 items-center border-b-[3px] border-transparent text-base font-medium whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground",
                "aria-[current=true]:border-(--pm-accent-text) aria-[current=true]:font-bold aria-[current=true]:text-foreground",
                // Dentro del contenedor con scroll el anillo exterior se recortaría: va por dentro.
                "outline-none focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-inset",
              )}
            >
              {category.name.text}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function MantelMenu({ business, lang, view, texts, colors, font, logoUrl }: MenuTemplateProps) {
  if (view.categories.length === 0) {
    return (
      <MenuRoot template={manifest.id} lang={lang} colors={colors} font={font} className="flex flex-col">
        <EmptyMenu businessName={business.name} texts={texts} />
        <MadeWithCartela texts={texts} className="border-t" />
      </MenuRoot>
    );
  }

  return (
    <MenuRoot template={manifest.id} lang={lang} colors={colors} font={font} className="flex flex-col">
      <header className="mx-auto flex w-full max-w-2xl flex-col gap-3.5 px-5 pt-4 pb-4">
        <div className="flex items-center justify-between gap-3">
          <BusinessMark name={business.name} logoUrl={logoUrl} variant="outline" />
          <LanguagePill current={lang} languages={business.enabledLanguages} texts={texts} />
        </div>
        <h1 className="font-(family-name:--pm-font-heading) text-[38px] leading-[1.1] font-semibold tracking-[-0.02em] [overflow-wrap:anywhere]">
          {business.name}
        </h1>
        {business.location ? <p className="text-[15px] text-muted-foreground">{business.location}</p> : null}
      </header>

      <LanguageSheet
        slug={business.slug}
        businessName={business.name}
        current={lang}
        languages={business.enabledLanguages}
        texts={texts}
      />

      <CategoryTabs categories={view.categories} label={texts.categories} />

      <main className="mx-auto w-full max-w-2xl flex-1 px-5 pb-8">
        <UntranslatedNote view={view} lang={lang} texts={texts} className="mt-5" />
        {/* Pestañas: solo se ve la categoría elegida (la primera al cargar). Sin JS se ven todas. */}
        {view.categories.length > 1 ? (
          <noscript>
            <style>{"[data-tab-section][hidden]{display:block !important}"}</style>
          </noscript>
        ) : null}
        {view.categories.map((category, index) => (
          <Section key={category.id} category={category} lang={lang} texts={texts} hidden={view.categories.length > 1 && index > 0} />
        ))}
      </main>

      <MenuFooter texts={texts} location={business.location} />
    </MenuRoot>
  );
}
