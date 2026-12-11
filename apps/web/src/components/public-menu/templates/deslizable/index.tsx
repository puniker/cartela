import { ListIcon, MapPinIcon, RotateCcwIcon } from "lucide-react";

import { AllergyNotice } from "../../shared/allergy-notice";
import { LanguageSwitcher } from "../../shared/language-switcher";
import { MenuLogo } from "../../shared/menu-logo";
import { MENU_ROOT_ID, MenuRoot } from "../../shared/menu-root";
import { PoweredBy } from "../../shared/powered-by";
import { fillText, langOf } from "../../shared/text-helpers";
import { UntranslatedNote } from "../../shared/untranslated-note";
import type { MenuTemplateProps } from "../types";
import { LIST_HASH, categoryStarts } from "./deck";
import { DeckControls } from "./deck-controls";
import { DishSlide } from "./dish-slide";
import { ListDialog } from "./list-dialog";
import { ListView } from "./list-view";
import { getDeslizableTexts } from "./texts";

import "./deslizable.css";

/** Ids fijos: solo hay una carta por página (la raíz ya es `#carta`). */
const APP_ID = "dz-app";
const TRACK_ID = "dz-track";
const TABS_ID = "dz-tabs";

/**
 * Sin JS: fuera la barra de Anterior/Siguiente (necesita la isla) y barra de scroll fina en la
 * pista para quien no tenga gesto táctil ni trackpad. Constante, sin datos del usuario.
 */
const NO_SCRIPT_CSS = ".dz .dz-controls{display:none!important}.dz .dz-track{scrollbar-width:thin}";

/** Pastilla de acción (≥ 44 px) para los enlaces de la ficha de cierre y la cabecera. */
const PILL =
  "inline-flex h-11 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-semibold whitespace-nowrap outline-none focus-visible:ring-[3px] focus-visible:ring-ring";

/**
 * Deslizable (plantilla B, specs/plantillas-carta-v2/spec.md): un plato por pantalla sobre fondo
 * oscuro, que se pasa con el dedo como las stories.
 *
 * - Cabecera compacta (logo, nombre e idiomas), pestañas de categorías y «Ver en lista».
 * - Una sola pista horizontal con scroll-snap nativo con TODOS los platos en orden y una ficha
 *   de cierre (aviso de alergias y pie): de la última ficha de una categoría se pasa a la
 *   primera de la siguiente. Patrón de carrusel de la APG (región etiquetada, fichas como grupos
 *   «Plato X de Y», botones Anterior y Siguiente, anuncio discreto).
 * - «Ver en lista» (`#lista`): toda la carta en vertical, como diálogo a pantalla completa.
 *
 * Universal (D7): sin hooks ni async; la interacción va en dos islas (`DeckControls`, `ListDialog`).
 * Sin JS se lee todo: la pista se desliza con el scroll nativo, las pestañas son anclas y la
 * lista se abre con `:target`. La paleta y la tipografía llegan ya resueltas en `colors` y `font`.
 */
export function DeslizableMenu({ business, lang, view, texts, colors, font, logoUrl }: MenuTemplateProps) {
  const own = getDeslizableTexts(lang);
  const { categories } = view;
  const counts = categories.map((category) => category.dishes.length);
  const starts = categoryStarts(counts);
  const first = categories[0];

  return (
    <MenuRoot template="deslizable" lang={lang} colors={colors} font={font} className="dz">
      <noscript>
        <style>{NO_SCRIPT_CSS}</style>
      </noscript>

      <div id={APP_ID} className="mx-auto flex h-dvh w-full max-w-lg flex-col overflow-hidden">
        <header className="flex items-center gap-3 px-4 pt-[max(0.75rem,env(safe-area-inset-top))]">
          {/* Decorativo: el nombre va al lado, en el h1. */}
          {logoUrl ? (
            <MenuLogo src={logoUrl} alt="" width={96} height={40} className="h-10 w-auto max-w-24 [--pm-logo-plate-pad:0.25rem]" />
          ) : null}
          <h1 className="line-clamp-2 min-w-0 flex-1 font-(family-name:--pm-font-heading) text-xl leading-tight font-extrabold tracking-tight [overflow-wrap:anywhere]">
            {business.name}
          </h1>
          <LanguageSwitcher
            slug={business.slug}
            current={lang}
            languages={business.enabledLanguages}
            label={texts.language}
            className="-mr-2 max-w-[55%] shrink-0"
          />
        </header>

        {first ? (
          <div className="flex items-center gap-1 pr-4">
            {categories.length > 1 ? (
              <nav id={TABS_ID} aria-label={texts.categories} className="dz-tabs min-w-0 flex-1">
                <ul className="pm-scroll-x pm-fade-end flex gap-1.5 py-2 pr-6 pl-4">
                  {categories.map((category, index) => (
                    <li key={category.id} className="shrink-0">
                      <a
                        href={`#${category.anchorId}`}
                        data-dz-cat={index}
                        lang={langOf(category.name)}
                        aria-current={index === 0 ? "true" : undefined}
                        className="flex h-11 items-center rounded-full border border-transparent px-4 text-sm font-semibold whitespace-nowrap text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-inset aria-[current=true]:border-(--pm-primary-border) aria-[current=true]:bg-(--pm-primary) aria-[current=true]:text-(--pm-on-primary)"
                      >
                        {category.name.text}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
            ) : (
              <p
                lang={langOf(first.name)}
                className="min-w-0 flex-1 truncate py-2 pl-4 text-sm font-semibold tracking-[0.18em] text-muted-foreground uppercase"
              >
                {first.name.text}
              </p>
            )}
            <a href={`#${LIST_HASH}`} className={`${PILL} px-3.5 text-foreground hover:bg-muted`}>
              <ListIcon aria-hidden="true" className="size-4" />
              {texts.listView}
            </a>
          </div>
        ) : null}

        <UntranslatedNote view={view} lang={lang} texts={texts} className="px-4 pb-1 text-xs" />

        {first ? (
          <main className="flex min-h-0 flex-1 flex-col">
            <section aria-roledescription={own.carousel} aria-label={own.deck} className="flex min-h-0 flex-1 flex-col">
              <div id={TRACK_ID} className="dz-track min-h-0 flex-1">
                {categories.map((category, ci) =>
                  category.dishes.map((dish, di) => (
                    <div
                      key={dish.id}
                      // La primera ficha de cada categoría es el destino de su pestaña (ancla sin JS).
                      id={di === 0 ? category.anchorId : undefined}
                      role="group"
                      aria-roledescription={own.slide}
                      aria-label={fillText(own.dishPosition, { current: di + 1, total: category.dishes.length })}
                      data-dz-slide=""
                      className="dz-slide h-full px-3 pt-1 pb-2"
                    >
                      <DishSlide
                        dish={dish}
                        category={category.name}
                        current={di + 1}
                        total={category.dishes.length}
                        texts={texts}
                        priority={starts[ci] === 0 && di === 0}
                      />
                    </div>
                  )),
                )}

                {/* Ficha de cierre: aviso de alergias y pie legal. */}
                <div
                  role="group"
                  aria-roledescription={own.slide}
                  aria-label={own.end}
                  data-dz-slide=""
                  className="dz-slide h-full px-3 pt-1 pb-2"
                >
                  <div className="dz-scroll flex h-full flex-col rounded-[1.75rem] border bg-card px-6 py-6 text-card-foreground">
                    <div className="mt-auto">
                      <h2 className="font-(family-name:--pm-font-heading) text-4xl leading-[1.05] font-extrabold tracking-tight text-balance">
                        {own.end}
                      </h2>
                      <span aria-hidden="true" className="mt-4 block h-1.5 w-14 rounded-full bg-(--pm-primary)" />
                      <p className="mt-4 text-base text-muted-foreground [overflow-wrap:anywhere]">{business.name}</p>
                      {business.location ? (
                        <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
                          <MapPinIcon aria-hidden="true" className="size-4 shrink-0" />
                          <span>{business.location}</span>
                        </p>
                      ) : null}
                      <AllergyNotice texts={texts} className="mt-6" />
                      <div className="mt-6 flex flex-wrap gap-3">
                        <a
                          href={`#${first.anchorId}`}
                          data-dz-go="0"
                          className={`${PILL} border-(--pm-primary-border) bg-(--pm-primary) text-(--pm-on-primary)`}
                        >
                          <RotateCcwIcon aria-hidden="true" className="size-4" />
                          {own.restart}
                        </a>
                        <a href={`#${LIST_HASH}`} className={`${PILL} text-foreground hover:bg-muted`}>
                          <ListIcon aria-hidden="true" className="size-4" />
                          {texts.listView}
                        </a>
                      </div>
                      <PoweredBy texts={texts} className="mt-4" />
                    </div>
                  </div>
                </div>
              </div>

              <DeckControls
                trackId={TRACK_ID}
                tabsId={TABS_ID}
                counts={counts}
                labels={{
                  previous: texts.previous,
                  next: texts.next,
                  position: texts.position,
                  dishPosition: own.dishPosition,
                  end: own.end,
                }}
                className="dz-controls px-4 pt-1 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
              />
            </section>
          </main>
        ) : (
          <main className="flex min-h-0 flex-1 flex-col justify-between gap-8 overflow-y-auto px-4 pt-8 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
            <p className="py-12 text-center text-lg text-muted-foreground">{texts.emptyMenu}</p>
            <footer className="flex flex-col items-center gap-3 text-center">
              <AllergyNotice texts={texts} className="w-full" />
              <PoweredBy texts={texts} />
            </footer>
          </main>
        )}
      </div>

      {first ? (
        <>
          <ListView
            id={LIST_HASH}
            title={business.name}
            lang={lang}
            location={business.location}
            view={view}
            texts={texts}
          />
          <ListDialog rootId={MENU_ROOT_ID} appId={APP_ID} dialogId={LIST_HASH} />
        </>
      ) : null}
    </MenuRoot>
  );
}
