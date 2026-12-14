import type { AppLanguage } from "@cartela/shared/languages";
import { ArrowLeftIcon, ArrowRightIcon, ChevronLeftIcon, ChevronRightIcon, XIcon } from "lucide-react";
import Image from "next/image";

import type { MenuTexts } from "@/lib/public-menu/menu-i18n";
import type { CategoryView, DishView, MenuView } from "@/lib/public-menu/view-model";
import { cn } from "@/lib/utils";

import { AllergenList } from "../../shared/allergen-list";
import { AllergyNotice } from "../../shared/allergy-notice";
import { CategoryIcon } from "../../shared/category-icon";
import { DishPrice } from "../../shared/dish-price";
import { EmptyMenu } from "../../shared/empty-menu";
import { LanguagePill, LanguageSheet } from "../../shared/language-sheet";
import { MadeWithCartela } from "../../shared/made-with-cartela";
import { MenuLogo } from "../../shared/menu-logo";
import { MENU_ROOT_ID, MenuRoot } from "../../shared/menu-root";
import { SoldOutBadge } from "../../shared/sold-out-badge";
import { dishCount, fillText, langOf } from "../../shared/text-helpers";
import { UntranslatedItem } from "../../shared/untranslated-item";
import { UntranslatedNote } from "../../shared/untranslated-note";
import type { MenuTemplateProps } from "../types";
import manifest from "./manifest";

/*
 * Noche (diseño g6R8G / z50FyT / e2S5lP): portada con la foto y el índice de categorías; cada
 * categoría es una vista a pantalla completa (`#c-<id>`) con fichas de foto grande, y cada bebida
 * tiene su ficha a pantalla completa (`#p-<id>`, dentro de la de su categoría) con anterior y
 * siguiente. Vistas: shared/menu-views.ts (sin JS, con `:target`). Todo el contenido está en el
 * HTML del servidor. Siempre oscura: la paleta es la del manifiesto (`data-theme-scope="dark"`).
 *
 * Texto sobre foto: blanco fijo sobre un degradado negro (≥ 4.5:1 en la zona del texto, spec
 * §7.3). La foto de portada es la de la primera bebida con foto (no hay campo de portada, D8).
 */

/** Raíz: Big Shoulders es la display de Noche (`font_family` «sans», menu-colors.css). */
const ROOT = "flex flex-col [--pm-font-display:var(--font-big-shoulders)]";

/** Botón redondo de 44 px de las barras superiores. */
const ROUND_BUTTON =
  "flex size-11 shrink-0 items-center justify-center rounded-full bg-background/70 text-foreground backdrop-blur-sm outline-none hover:bg-background/90 focus-visible:ring-[3px] focus-visible:ring-ring";

const TITLE = "font-(family-name:--pm-font-heading) font-extrabold tracking-[0.01em] uppercase [overflow-wrap:anywhere]";

const categoryViewId = (category: CategoryView) => `c-${category.id}`;
const dishViewId = (dish: DishView) => `p-${dish.id}`;

function Cover({ name, location, photo }: { name: string; location: string | null; photo: string | null }) {
  return (
    // Con foto: 300 px y texto blanco sobre el degradado. Si la foto no carga, MenuEnhancements
    // oculta `[data-dish-photo]` y quita `data-photo`: el bloque se encoge y el texto sigue legible
    // (la página de Noche siempre es oscura).
    <div data-photo={photo ? "" : undefined} className="group/cover relative mx-auto w-full max-w-2xl">
      {photo ? (
        <div data-dish-photo="" className="absolute inset-0 overflow-hidden sm:rounded-3xl">
          <Image
            src={photo}
            alt=""
            fill
            sizes="(min-width: 672px) 672px, 100vw"
            loading="eager"
            fetchPriority="high"
            className="object-cover"
          />
          <div className="absolute inset-0 bg-linear-to-t from-black/90 via-black/55 via-45% to-black/0" />
        </div>
      ) : null}
      <div className="relative flex flex-col justify-end gap-1.5 px-5 pt-4 pb-5 group-data-photo/cover:min-h-[300px] group-data-photo/cover:text-white">
        <h1 className={cn(TITLE, "text-[40px] leading-[0.95]")}>{name}</h1>
        {location ? (
          <p className="text-sm text-muted-foreground group-data-photo/cover:text-white/90">{location}</p>
        ) : null}
      </div>
    </div>
  );
}

function CategoryIndex({ view, texts }: { view: MenuView; texts: MenuTexts }) {
  return (
    <nav aria-label={texts.categories}>
      <ul className="divide-y">
        {view.categories.map((category) => (
          <li key={category.id}>
            <a
              href={`#${categoryViewId(category)}`}
              className="group/row flex min-h-16 items-center gap-3.5 rounded-lg py-2 outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
            >
              <CategoryIcon icon={category.icon} className="size-[22px] shrink-0 text-(--pm-primary-text)" />
              <span lang={langOf(category.name)} className={cn(TITLE, "min-w-0 flex-1 text-2xl leading-none font-bold")}>
                {category.name.text}
              </span>
              <span className="shrink-0 text-[13px] text-muted-foreground">
                {dishCount(texts, category.dishes.length, category.kind)}
              </span>
              <ArrowRightIcon
                aria-hidden="true"
                className="size-5 shrink-0 transition-transform group-hover/row:translate-x-0.5 motion-reduce:transition-none"
              />
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Ficha de bebida en la lista de su categoría: foto grande con nombre y precio encima. */
function DrinkCard({ dish, lang, texts }: { dish: DishView; lang: AppLanguage; texts: MenuTexts }) {
  return (
    <article
      data-dish=""
      data-photo={dish.imageUrl ? "" : undefined}
      className={cn("group/card flex flex-col gap-2.5", dish.soldOut && "text-muted-foreground")}
    >
      <a
        href={`#${dishViewId(dish)}`}
        className="relative flex min-h-24 items-end overflow-hidden rounded-[18px] bg-card outline-none focus-visible:ring-[3px] focus-visible:ring-ring group-data-photo/card:h-[190px]"
      >
        {dish.imageUrl ? (
          <div data-dish-photo="" className={cn("absolute inset-0", dish.soldOut && "opacity-45")}>
            <Image
              src={dish.imageUrl}
              alt=""
              fill
              sizes="(min-width: 672px) 632px, calc(100vw - 40px)"
              // Diferida: está en una vista oculta hasta que se abre la categoría (no se descarga antes).
              loading="lazy"
              className="object-cover"
            />
            <div className="absolute inset-0 bg-linear-to-t from-black/85 via-black/45 to-black/0" />
          </div>
        ) : null}
        <span className="relative flex w-full items-end justify-between gap-3 p-4 group-data-photo/card:text-white">
          <span lang={langOf(dish.name)} className={cn(TITLE, "min-w-0 text-[28px] leading-[0.95]")}>
            {dish.name.text}
          </span>
          <DishPrice dish={dish} as="span" className="text-lg font-bold" />
        </span>
        {dish.soldOut ? (
          <SoldOutBadge texts={texts} className="absolute top-4 left-4 h-7 rounded-full px-2.5 text-[13px] font-extrabold" />
        ) : null}
      </a>
      <UntranslatedItem dish={dish} lang={lang} texts={texts} />
      {dish.description ? (
        <p lang={langOf(dish.description)} className="text-[15px] leading-[22px] text-muted-foreground">
          {dish.description.text}
        </p>
      ) : null}
      <AllergenList allergens={dish.allergens} texts={texts} />
    </article>
  );
}

/** Ficha de bebida a pantalla completa, con anterior/siguiente dentro de su categoría. */
function DrinkView({
  dish,
  category,
  index,
  lang,
  texts,
}: {
  dish: DishView;
  category: CategoryView;
  index: number;
  lang: AppLanguage;
  texts: MenuTexts;
}) {
  const id = dishViewId(dish);
  const titleId = `${id}-h`;
  const previous = category.dishes[index - 1];
  const next = category.dishes[index + 1];
  const stepClass =
    "flex h-[52px] items-center justify-center gap-1.5 rounded-[14px] border border-foreground/25 text-[15px] font-bold outline-none hover:bg-foreground/[0.06] focus-visible:ring-[3px] focus-visible:ring-ring";

  return (
    <div
      id={id}
      data-pm-view="screen"
      data-photo={dish.imageUrl ? "" : undefined}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="pm-view group/drink fixed inset-0 z-[55] flex-col overflow-y-auto overscroll-contain bg-background text-foreground"
    >
      <div className="relative mx-auto w-full max-w-2xl">
        {dish.imageUrl ? (
          <div data-dish-photo="" className={cn("relative h-[400px] max-h-[55dvh]", dish.soldOut && "opacity-60")}>
            <Image
              src={dish.imageUrl}
              alt=""
              fill
              sizes="(min-width: 672px) 672px, 100vw"
              loading="lazy"
              className="object-cover"
            />
            {/* Funde la foto con la página y oscurece arriba, bajo los botones. */}
            <div className="absolute inset-0 bg-linear-to-b from-black/40 via-transparent via-30% to-background" />
          </div>
        ) : null}
        <div className="flex items-start justify-between px-5 pt-4 pb-2 group-data-photo/drink:absolute group-data-photo/drink:inset-x-0 group-data-photo/drink:top-0">
          <a href={`#${categoryViewId(category)}`} data-pm-close="" aria-label={texts.back} className={ROUND_BUTTON}>
            <ArrowLeftIcon aria-hidden="true" className="size-5" />
          </a>
          <a href={`#${MENU_ROOT_ID}`} data-pm-close="all" aria-label={texts.close} className={ROUND_BUTTON}>
            <XIcon aria-hidden="true" className="size-5" />
          </a>
        </div>
      </div>

      <div className="relative mx-auto flex w-full max-w-2xl flex-col gap-3.5 px-5 pt-2 pb-6">
        <p className="text-[13px] font-bold tracking-[1px] text-(--pm-primary-text) uppercase">
          <span lang={langOf(category.name)}>{category.name.text}</span>
          {" · "}
          {fillText(texts.position, { current: index + 1, total: category.dishes.length })}
        </p>
        <div className="flex items-end justify-between gap-3">
          <h3 id={titleId} lang={langOf(dish.name)} className={cn(TITLE, "min-w-0 text-[44px] leading-[0.95]")}>
            {dish.name.text}
          </h3>
          <DishPrice dish={dish} className="pb-1 text-[22px] font-bold" />
        </div>
        {dish.soldOut ? <SoldOutBadge texts={texts} className="h-7 rounded-full px-2.5 text-[13px] font-extrabold" /> : null}
        <UntranslatedItem dish={dish} lang={lang} texts={texts} />
        {dish.description ? (
          <p lang={langOf(dish.description)} className="text-base leading-6 text-foreground/85">
            {dish.description.text}
          </p>
        ) : null}
        <div className="flex flex-col gap-2.5 rounded-2xl bg-card p-4">
          {dish.allergens.length > 0 ? (
            <>
              <p className="text-[13px] font-extrabold tracking-[1px] text-muted-foreground uppercase">{texts.contains}</p>
              <AllergenList allergens={dish.allergens} texts={texts} size="md" className="gap-2" />
            </>
          ) : null}
          <p className="text-[13px] text-muted-foreground">{texts.allergyNotice}</p>
        </div>
        {previous || next ? (
          <nav aria-label={category.name.text} className="grid grid-cols-2 gap-3">
            {previous ? (
              <a href={`#${dishViewId(previous)}`} data-pm-step="" className={stepClass}>
                <ChevronLeftIcon aria-hidden="true" className="size-[18px]" />
                {texts.previous}
              </a>
            ) : (
              <span />
            )}
            {next ? (
              <a href={`#${dishViewId(next)}`} data-pm-step="" className={stepClass}>
                {texts.next}
                <ChevronRightIcon aria-hidden="true" className="size-[18px]" />
              </a>
            ) : null}
          </nav>
        ) : null}
      </div>
      <MadeWithCartela texts={texts} className="mt-auto border-t" />
    </div>
  );
}

/** Vista a pantalla completa de una categoría, con las fichas de sus bebidas dentro. */
function CategoryScreen({
  category,
  index,
  total,
  business,
  lang,
  texts,
}: {
  category: CategoryView;
  index: number;
  total: number;
  business: MenuTemplateProps["business"];
  lang: AppLanguage;
  texts: MenuTexts;
}) {
  const id = categoryViewId(category);
  const titleId = `${id}-h`;
  return (
    <section
      id={id}
      data-pm-view="screen"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="pm-view fixed inset-0 z-50 flex-col overflow-y-auto overscroll-contain bg-background text-foreground"
    >
      <div className="sticky top-0 z-10 bg-background/90 backdrop-blur-sm">
        <div className="mx-auto flex w-full max-w-2xl items-center justify-between gap-3 px-5 pt-3 pb-2">
          <a
            href={`#${MENU_ROOT_ID}`}
            data-pm-close=""
            className="inline-flex h-11 items-center gap-1.5 rounded-full bg-foreground/[0.08] pr-3 pl-2 text-[15px] font-bold outline-none hover:bg-foreground/[0.14] focus-visible:ring-[3px] focus-visible:ring-ring"
          >
            <ArrowLeftIcon aria-hidden="true" className="size-5" />
            {texts.back}
          </a>
          <LanguagePill current={lang} languages={business.enabledLanguages} texts={texts} />
        </div>
      </div>
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-0.5 px-5 pt-2 pb-4">
        <h2 id={titleId} lang={langOf(category.name)} className={cn(TITLE, "text-[38px] leading-none")}>
          {category.name.text}
        </h2>
        <p className="text-[13px] text-muted-foreground">
          {fillText(texts.position, { current: index + 1, total })}
          {" · "}
          {dishCount(texts, category.dishes.length, category.kind)}
        </p>
      </div>
      <ul className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-5 pb-8">
        {category.dishes.map((dish) => (
          <li key={dish.id}>
            <DrinkCard dish={dish} lang={lang} texts={texts} />
          </li>
        ))}
      </ul>
      {category.dishes.map((dish, i) => (
        <DrinkView key={dish.id} dish={dish} category={category} index={i} lang={lang} texts={texts} />
      ))}
      <MadeWithCartela texts={texts} className="mt-auto border-t" />
    </section>
  );
}

export function NocheMenu({ business, lang, view, texts, colors, font, logoUrl }: MenuTemplateProps) {
  if (view.categories.length === 0) {
    return (
      <MenuRoot template={manifest.id} lang={lang} colors={colors} font={font} className={ROOT}>
        <EmptyMenu businessName={business.name} texts={texts} />
        <MadeWithCartela texts={texts} className="border-t" />
      </MenuRoot>
    );
  }

  const cover = view.categories.flatMap((c) => c.dishes).find((d) => d.imageUrl)?.imageUrl ?? null;

  return (
    <MenuRoot template={manifest.id} lang={lang} colors={colors} font={font} className={ROOT}>
      <header>
        <div className="mx-auto flex w-full max-w-2xl items-center justify-between gap-3 px-5 pt-3 pb-2">
          {logoUrl ? (
            <MenuLogo src={logoUrl} alt={business.name} height={44} width={160} preload={!cover} className="h-11 w-auto max-w-40" />
          ) : (
            // Sin logo, la marca de texto del diseño g6R8G: «● FAROLA», el farol (punto del color del
            // local) en línea con el nombre. Decorativa: el nombre accesible es el <h1> de la portada.
            <p aria-hidden="true" className="flex min-w-0 items-center gap-2">
              <span className="size-3.5 shrink-0 rounded-full bg-(--pm-primary-text)" />
              <span className={cn(TITLE, "truncate text-[26px] leading-tight tracking-[2px]")}>
                {business.name}
              </span>
            </p>
          )}
          <LanguagePill current={lang} languages={business.enabledLanguages} texts={texts} />
        </div>
        <Cover name={business.name} location={business.location} photo={cover} />
      </header>

      <LanguageSheet
        slug={business.slug}
        businessName={business.name}
        current={lang}
        languages={business.enabledLanguages}
        texts={texts}
      />

      <main className="mx-auto w-full max-w-2xl flex-1 px-5 pt-2 pb-8">
        <UntranslatedNote view={view} lang={lang} texts={texts} className="mb-2" />
        <CategoryIndex view={view} texts={texts} />
        <AllergyNotice texts={texts} className="mt-6" />
      </main>

      {view.categories.map((category, index) => (
        <CategoryScreen
          key={category.id}
          category={category}
          index={index}
          total={view.categories.length}
          business={business}
          lang={lang}
          texts={texts}
        />
      ))}

      <MadeWithCartela texts={texts} className="border-t" />
    </MenuRoot>
  );
}
