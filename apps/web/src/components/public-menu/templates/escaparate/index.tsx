import { MapPinIcon } from "lucide-react";

import { AllergyNotice } from "../../shared/allergy-notice";
import { LanguageSwitcher } from "../../shared/language-switcher";
import { MenuLogo } from "../../shared/menu-logo";
import { MenuRoot } from "../../shared/menu-root";
import { PoweredBy } from "../../shared/powered-by";
import { langOf } from "../../shared/text-helpers";
import { UntranslatedNote } from "../../shared/untranslated-note";
import type { MenuTemplateProps } from "../types";
import { CategoryCard } from "./category-card";
import { CategoryViewDialog } from "./category-view";
import { DishRow } from "./dish-row";
import { DishViewDialog } from "./dish-view";
import { EscaparateNav } from "./escaparate-nav";
import { cardLayout } from "./layout";
import { getEscaparateTexts } from "./texts";

import "./escaparate.css";

/** `id` del contenedor de la plantilla (lo usa la isla `EscaparateNav`). */
const ESC_ROOT_ID = "escaparate";

/**
 * Escaparate (spec v2 §7, plantilla A): navegación por pantallas, como una app.
 * - Portada: logo, nombre, ubicación, idiomas y las categorías en tarjetas grandes (foto del
 *   primer plato con foto o bloque del color del negocio). Aviso de alergias y pie legal.
 * - Categoría (`#c-<id>`) y ficha de plato (`#p-<id>`): diálogos a pantalla completa.
 * - Una sola categoría: sus platos van directamente en la portada.
 *
 * Universal (D7): sin hooks ni async. Todo el contenido está en el HTML del servidor; sin JS se
 * navega con anclas y `:target` (escaparate.css). La isla `EscaparateNav` añade historial,
 * foco, Escape, `inert` y transiciones. La paleta y la tipografía llegan en `colors` y `font`.
 */
export function EscaparateMenu({ business, lang, view, texts, colors, font, logoUrl }: MenuTemplateProps) {
  const own = getEscaparateTexts(lang);
  const categories = view.categories;
  const single = categories.length === 1 ? categories[0] : null;

  return (
    <MenuRoot template="escaparate" lang={lang} colors={colors} font={font}>
      <div id={ESC_ROOT_ID} className="pm-esc flex min-h-dvh flex-col">
        <div data-esc-home="" className="mx-auto flex w-full max-w-5xl flex-1 flex-col">
          <header className="px-4 pt-[calc(0.5rem+env(safe-area-inset-top))] sm:px-6">
            <div className="flex min-h-11 justify-end">
              <LanguageSwitcher
                slug={business.slug}
                current={lang}
                languages={business.enabledLanguages}
                label={texts.language}
                className="-mr-1"
              />
            </div>
            <div className="mt-4 flex items-center gap-4 sm:mt-6">
              {logoUrl ? (
                <MenuLogo
                  src={logoUrl}
                  alt={business.name}
                  width={160}
                  height={80}
                  className="h-16 w-auto max-w-32 sm:h-20 sm:max-w-40"
                />
              ) : null}
              <div className="min-w-0">
                <h1 className="font-(family-name:--pm-font-heading) text-3xl leading-[1.05] font-extrabold tracking-tight [overflow-wrap:anywhere] sm:text-4xl">
                  {business.name}
                </h1>
                {business.location ? (
                  <p className="mt-1.5 flex items-center gap-1.5 text-sm text-muted-foreground">
                    <MapPinIcon aria-hidden="true" className="size-4 shrink-0 text-(--pm-primary-text)" />
                    <span>{business.location}</span>
                  </p>
                ) : null}
              </div>
            </div>
          </header>

          <main className="flex-1 px-4 pt-8 pb-2 sm:px-6">
            <UntranslatedNote view={view} lang={lang} texts={texts} className="mb-4" />
            {categories.length === 0 ? (
              <p className="rounded-3xl border bg-card px-6 py-12 text-center text-lg text-muted-foreground">
                {texts.emptyMenu}
              </p>
            ) : single ? (
              // Una sola categoría: sin tarjeta intermedia, los platos directamente.
              <section aria-labelledby="esc-single-h">
                <h2
                  id="esc-single-h"
                  lang={langOf(single.name)}
                  className="mb-4 font-(family-name:--pm-font-heading) text-2xl font-extrabold tracking-tight [overflow-wrap:anywhere]"
                >
                  {single.name.text}
                </h2>
                <ul className="mx-auto flex max-w-2xl flex-col gap-3">
                  {single.dishes.map((dish) => (
                    <DishRow key={dish.id} dish={dish} texts={texts} anchored />
                  ))}
                </ul>
              </section>
            ) : (
              <section aria-labelledby="esc-menu-h">
                <h2
                  id="esc-menu-h"
                  className="mb-4 text-sm font-bold tracking-wide text-(--pm-primary-text) uppercase"
                >
                  {own.menuHeading}
                </h2>
                <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
                  {categories.map((category, index) => (
                    <CategoryCard
                      key={category.id}
                      category={category}
                      index={index}
                      total={categories.length}
                      texts={texts}
                    />
                  ))}
                </ul>
              </section>
            )}
          </main>

          <footer className="px-4 pt-10 pb-[calc(2rem+env(safe-area-inset-bottom))] text-center sm:px-6">
            <AllergyNotice texts={texts} className="mx-auto mb-6 max-w-2xl rounded-2xl bg-card" />
            {business.location ? <p className="mb-2 text-sm text-muted-foreground">{business.location}</p> : null}
            <PoweredBy texts={texts} />
          </footer>
        </div>

        {/* Vistas a pantalla completa: fuera de la portada para poder dejarla `inert`. */}
        {single
          ? null
          : categories.map((category, index) => (
              <CategoryViewDialog
                key={category.id}
                category={category}
                tone={cardLayout(index, categories.length).tone}
                texts={texts}
              />
            ))}
        {categories.flatMap((category) =>
          category.dishes.map((dish) => (
            <DishViewDialog
              key={dish.id}
              dish={dish}
              categoryId={single ? null : category.id}
              categoryName={category.name}
              texts={texts}
            />
          )),
        )}

        <EscaparateNav rootId={ESC_ROOT_ID} />
      </div>
    </MenuRoot>
  );
}
