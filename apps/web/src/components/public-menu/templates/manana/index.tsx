import type { AppLanguage } from "@cartela/shared/languages";
import { XIcon } from "lucide-react";
import Image from "next/image";

import type { MenuTexts } from "@/lib/public-menu/menu-i18n";
import type { CategoryView, DishView } from "@/lib/public-menu/view-model";
import { cn } from "@/lib/utils";

import { AllergenList } from "../../shared/allergen-list";
import { BusinessMark } from "../../shared/business-mark";
import { CategoryIcon } from "../../shared/category-icon";
import { DishPrice } from "../../shared/dish-price";
import { EmptyMenu } from "../../shared/empty-menu";
import { LanguagePill, LanguageSheet } from "../../shared/language-sheet";
import { MadeWithCartela } from "../../shared/made-with-cartela";
import { MenuFooter } from "../../shared/menu-footer";
import { MENU_ROOT_ID, MenuRoot } from "../../shared/menu-root";
import { SoldOutBadge } from "../../shared/sold-out-badge";
import { langOf } from "../../shared/text-helpers";
import { UntranslatedItem } from "../../shared/untranslated-item";
import { UntranslatedNote } from "../../shared/untranslated-note";
import type { MenuTemplateProps } from "../types";
import manifest from "./manifest";

/*
 * Mañana (diseño QDXBj / HTDpD): cabecera con la marca del local, chips de categoría con icono
 * fijos arriba (sustituyen el contenido: `MenuEnhancements` muestra solo la elegida; sin JS son anclas y se ven todas), rejilla de tarjetas a 2 columnas
 * y ficha de cada plato en una hoja inferior (`#p-<id>`, vista `sheet` de shared/menu-views.ts;
 * sin JS, con `:target`). Sin foto, la tarjeta pone el nombre sobre un bloque del tono suave del
 * local (`--pm-primary-soft` con `--pm-primary-text`, ≥ 4.5:1 garantizado por `deriveMenuColors`).
 * No hay combo «El de siempre» ni saludo (D8).
 */

const sheetId = (dish: DishView) => `p-${dish.id}`;

function DishCard({ dish, texts, eager }: { dish: DishView; texts: MenuTexts; eager: boolean }) {
  const nameId = `${sheetId(dish)}-nombre`;
  return (
    <article
      data-dish=""
      data-photo={dish.imageUrl ? "" : undefined}
      className={cn(
        "group/card relative flex h-full flex-col overflow-hidden rounded-[20px] border border-foreground/[0.08] bg-card text-card-foreground",
        "has-[a:focus-visible]:ring-[3px] has-[a:focus-visible]:ring-ring",
        dish.soldOut && "text-muted-foreground",
      )}
    >
      {dish.imageUrl ? (
        <div data-dish-photo="" className={cn("relative h-[120px] shrink-0 bg-muted", dish.soldOut && "opacity-40")}>
          <Image
            src={dish.imageUrl}
            alt=""
            fill
            sizes="(min-width: 768px) 240px, 50vw"
            loading={eager ? "eager" : "lazy"}
            fetchPriority={eager ? "high" : undefined}
            className="object-cover"
          />
        </div>
      ) : null}
      {/* Sin foto (o si no carga): el nombre sobre un bloque del tono suave del local. Decorativo:
          el nombre accesible es el `<h3>`, que en ese caso queda solo para lectores de pantalla.
          Agotado: el bloque se «apaga» como la foto, con `muted` (texto AA, sin opacidad). */}
      <div
        aria-hidden="true"
        className={cn(
          "flex h-[120px] shrink-0 items-end border-b border-foreground/[0.08] p-3 group-data-photo/card:hidden",
          dish.soldOut ? "bg-muted text-muted-foreground" : "bg-(--pm-primary-soft) text-(--pm-primary-text)",
        )}
      >
        <p lang={langOf(dish.name)} className="line-clamp-3 font-(family-name:--pm-font-heading) text-lg leading-tight font-extrabold [overflow-wrap:anywhere]">
          {dish.name.text}
        </p>
      </div>
      {dish.soldOut ? (
        <SoldOutBadge texts={texts} className="absolute top-2.5 left-2.5 h-[26px] rounded-full px-2.5 font-extrabold" />
      ) : null}
      {/* Toda la tarjeta abre la ficha: enlace estirado sobre ella, con el nombre del plato como nombre accesible. */}
      <a href={`#${sheetId(dish)}`} aria-labelledby={nameId} className="absolute inset-0 z-[1] rounded-[20px] outline-none" />
      <div className="flex flex-1 flex-col gap-1.5 p-3">
        <h3
          id={nameId}
          lang={langOf(dish.name)}
          className="sr-only font-(family-name:--pm-font-heading) text-base leading-[19px] font-extrabold [overflow-wrap:anywhere] group-data-photo/card:not-sr-only"
        >
          {dish.name.text}
        </h3>
        <DishPrice dish={dish} className="text-start text-[15px] font-bold" />
        <AllergenList allergens={dish.allergens} texts={texts} size="xs" className="mt-auto gap-1 pt-0.5" />
      </div>
    </article>
  );
}

/** Ficha de un plato en hoja inferior (diseño HTDpD). */
function DishSheet({ dish, lang, texts }: { dish: DishView; lang: AppLanguage; texts: MenuTexts }) {
  const id = sheetId(dish);
  const titleId = `${id}-h`;
  const closeClass =
    "flex size-11 shrink-0 items-center justify-center rounded-full text-card-foreground outline-none hover:bg-card focus-visible:ring-[3px] focus-visible:ring-ring";
  return (
    <div
      id={id}
      data-pm-view="sheet"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="pm-view fixed inset-0 z-50 flex-col justify-end"
    >
      <a
        href={`#${MENU_ROOT_ID}`}
        data-pm-close=""
        tabIndex={-1}
        aria-hidden="true"
        className="pm-sheet-backdrop absolute inset-0 bg-black/55"
      />
      <div
        data-photo={dish.imageUrl ? "" : undefined}
        className="pm-sheet-panel group/sheet relative mx-auto flex max-h-[92dvh] w-full max-w-lg flex-col gap-3.5 overflow-y-auto overscroll-contain rounded-t-[28px] bg-card px-5 pt-2.5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] text-card-foreground"
      >
        <div aria-hidden="true" className="mx-auto h-[5px] w-10 shrink-0 rounded-full bg-foreground/20" />
        {dish.imageUrl ? (
          <div data-dish-photo="" className={cn("relative h-[210px] shrink-0 overflow-hidden rounded-[20px] bg-muted", dish.soldOut && "opacity-60")}>
            <Image
              src={dish.imageUrl}
              alt=""
              fill
              sizes="(min-width: 512px) 472px, calc(100vw - 40px)"
              loading="lazy"
              className="object-cover"
            />
          </div>
        ) : null}
        <div className="flex items-start justify-between gap-3">
          <h2
            id={titleId}
            lang={langOf(dish.name)}
            className="min-w-0 flex-1 font-(family-name:--pm-font-heading) text-[26px] leading-[29px] font-extrabold [overflow-wrap:anywhere]"
          >
            {dish.name.text}
          </h2>
          <DishPrice dish={dish} className="pt-0.5 text-xl font-extrabold" />
          {/* Cerrar: con foto, encima de ella (arriba a la derecha); sin foto (o si no carga), en esta fila. */}
          <a
            href={`#${MENU_ROOT_ID}`}
            data-pm-close=""
            aria-label={texts.close}
            className={cn(
              closeClass,
              "-mt-1.5 bg-muted group-data-photo/sheet:absolute group-data-photo/sheet:top-[39px] group-data-photo/sheet:right-[30px] group-data-photo/sheet:mt-0 group-data-photo/sheet:bg-card/90",
            )}
          >
            <XIcon aria-hidden="true" className="size-5" />
          </a>
        </div>
        {dish.soldOut ? <SoldOutBadge texts={texts} className="rounded-full px-2.5 font-extrabold" /> : null}
        <UntranslatedItem dish={dish} lang={lang} texts={texts} />
        {dish.description ? (
          <p lang={langOf(dish.description)} className="text-base leading-6 text-muted-foreground">
            {dish.description.text}
          </p>
        ) : null}
        <div className="flex flex-col gap-2 rounded-2xl bg-muted p-3.5">
          {dish.allergens.length > 0 ? (
            <>
              <p className="text-[13px] font-bold">{texts.contains}</p>
              <AllergenList allergens={dish.allergens} texts={texts} size="md" />
            </>
          ) : null}
          <p className="text-[13px] text-muted-foreground">{texts.allergyNotice}</p>
        </div>
      </div>
    </div>
  );
}

/** Chips de categoría con icono, fijos arriba (anclas). No se muestran con una sola categoría. */
function CategoryChips({ categories, label }: { categories: readonly CategoryView[]; label: string }) {
  if (categories.length < 2) return null;
  return (
    <nav aria-label={label} className="pm-nav sticky top-0 z-20 bg-background/95 backdrop-blur-sm">
      <ul data-menu-nav="" data-menu-tabs="" className="pm-scroll-x pm-fade-end mx-auto flex max-w-3xl gap-2 px-5 py-2.5">
        {categories.map((category, index) => (
          <li key={category.id} className="shrink-0 last:pr-6">
            <a
              href={`#${category.anchorId}`}
              lang={langOf(category.name)}
              aria-current={index === 0 ? "true" : undefined}
              className={cn(
                "flex h-11 items-center gap-2 rounded-full border border-foreground/[0.12] bg-card pr-4 pl-3 text-[15px] font-bold whitespace-nowrap text-card-foreground transition-colors hover:bg-muted",
                "aria-[current=true]:border-foreground aria-[current=true]:bg-foreground aria-[current=true]:text-background",
                "outline-none focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-inset",
              )}
            >
              <CategoryIcon icon={category.icon} className="size-[18px] shrink-0" />
              {category.name.text}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function Section({
  category,
  texts,
  first,
  hidden,
}: {
  category: CategoryView;
  texts: MenuTexts;
  first: boolean;
  hidden: boolean;
}) {
  const titleId = `${category.anchorId}-h`;
  return (
    <section id={category.anchorId} aria-labelledby={titleId} hidden={hidden} data-tab-section="" className="pt-5">
      <h2
        id={titleId}
        lang={langOf(category.name)}
        className="mb-3 flex items-center gap-2 font-(family-name:--pm-font-heading) text-[22px] leading-tight font-extrabold [overflow-wrap:anywhere]"
      >
        <CategoryIcon icon={category.icon} className="size-5 shrink-0 text-(--pm-primary-text)" />
        {category.name.text}
      </h2>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {category.dishes.map((dish, i) => (
          <li key={dish.id}>
            {/* La primera foto de la carta es la imagen principal de la primera pantalla. */}
            <DishCard dish={dish} texts={texts} eager={first && i < 2} />
          </li>
        ))}
      </ul>
    </section>
  );
}

export function MananaMenu({ business, lang, view, texts, colors, font, logoUrl }: MenuTemplateProps) {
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
      <header className="mx-auto flex w-full max-w-3xl flex-col gap-1.5 px-5 pt-4 pb-3.5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <BusinessMark name={business.name} logoUrl={logoUrl} variant="filled" size={44} />
            <h1 className="min-w-0 font-(family-name:--pm-font-heading) text-[26px] leading-tight font-extrabold [overflow-wrap:anywhere]">
              {business.name}
            </h1>
          </div>
          <LanguagePill current={lang} languages={business.enabledLanguages} texts={texts} />
        </div>
        {business.location ? <p className="text-sm text-muted-foreground">{business.location}</p> : null}
      </header>

      <LanguageSheet
        slug={business.slug}
        businessName={business.name}
        current={lang}
        languages={business.enabledLanguages}
        texts={texts}
      />

      <CategoryChips categories={view.categories} label={texts.categories} />

      <main className="mx-auto w-full max-w-3xl flex-1 px-5 pb-8">
        <UntranslatedNote view={view} lang={lang} texts={texts} className="mt-4" />
        {/* Chips: solo se ve la categoría elegida (la primera al cargar). Sin JS se ven todas. */}
        {view.categories.length > 1 ? (
          <noscript>
            <style>{"[data-tab-section][hidden]{display:block !important}"}</style>
          </noscript>
        ) : null}
        {view.categories.map((category, i) => (
          <Section
            key={category.id}
            category={category}
            texts={texts}
            first={i === 0}
            hidden={view.categories.length > 1 && i > 0}
          />
        ))}
      </main>

      {view.categories.flatMap((category) =>
        category.dishes.map((dish) => <DishSheet key={dish.id} dish={dish} lang={lang} texts={texts} />),
      )}

      <MenuFooter texts={texts} location={business.location} innerClassName="max-w-3xl" />
    </MenuRoot>
  );
}
