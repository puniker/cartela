import Image from "next/image";

import { AllergenList } from "../../shared/allergen-list";
import { AllergyNotice } from "../../shared/allergy-notice";
import { DishPrice } from "../../shared/dish-price";
import { LanguagePill, LanguageSheet } from "../../shared/language-sheet";
import { MadeWithCartela } from "../../shared/made-with-cartela";
import { MenuLogo } from "../../shared/menu-logo";
import { MenuRoot } from "../../shared/menu-root";
import { langOf } from "../../shared/text-helpers";
import { UntranslatedNote } from "../../shared/untranslated-note";
import type { MenuTemplateProps } from "../types";
import { BaseStyles } from "./islands";
import manifest from "./manifest";
import { getBaseTexts } from "./texts";

/*
 * Plantilla de partida (README.md): lista sencilla que cumple el contrato (spec §3.3). Universal:
 * sin hooks, async ni imports de servidor; las islas solo a través de ./islands.
 */

export function BaseMenu({ business, lang, view, texts, colors, font, logoUrl }: MenuTemplateProps) {
  const own = getBaseTexts(lang);

  return (
    <MenuRoot template={manifest.id} lang={lang} colors={colors} font={font}>
      <BaseStyles />
      <header className="mx-auto max-w-2xl px-4 pt-2 pb-6 sm:px-6">
        <div className="flex justify-end">
          <LanguagePill current={lang} languages={business.enabledLanguages} texts={texts} />
        </div>
        <div className="mt-4 flex items-center gap-4">
          {logoUrl ? <MenuLogo src={logoUrl} alt={business.name} className="h-14 w-auto max-w-40" preload /> : null}
          <div className="min-w-0">
            <h1 className="font-(family-name:--pm-font-heading) text-3xl font-semibold tracking-tight [overflow-wrap:anywhere]">
              {business.name}
            </h1>
            {business.location ? <p className="mt-1 text-sm text-muted-foreground">{business.location}</p> : null}
          </div>
        </div>
      </header>

      {/* Hoja de idiomas: vista `sheet` (shared/menu-views.ts), se abre con la píldora. */}
      <LanguageSheet
        slug={business.slug}
        businessName={business.name}
        current={lang}
        languages={business.enabledLanguages}
        texts={texts}
      />

      <main className="mx-auto max-w-2xl px-4 pb-2 sm:px-6">
        <UntranslatedNote view={view} lang={lang} texts={texts} className="mb-4" />
        {view.categories.length === 0 ? (
          <p className="px-4 py-12 text-center text-lg text-muted-foreground">{texts.emptyMenu}</p>
        ) : (
          view.categories.map((category) => (
            <section key={category.id} id={category.anchorId} aria-labelledby={`${category.anchorId}-h`} className="mt-8">
              <h2
                id={`${category.anchorId}-h`}
                lang={langOf(category.name)}
                className="pm-base-heading mb-4 font-(family-name:--pm-font-heading) text-xl font-semibold tracking-tight [overflow-wrap:anywhere]"
              >
                {category.name.text}
              </h2>
              <ul className="flex flex-col divide-y border-y">
                {category.dishes.map((dish) => (
                  <li key={dish.id} className="py-4">
                    {/* `data-dish`/`data-dish-photo`: MenuEnhancements oculta las fotos rotas (§3.3.4). */}
                    <article data-dish="" data-photo={dish.imageUrl ? "" : undefined} className="flex items-start gap-4">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-3">
                          <h3
                            lang={langOf(dish.name)}
                            className="font-(family-name:--pm-font-heading) text-base font-semibold [overflow-wrap:anywhere]"
                          >
                            {dish.name.text}
                          </h3>
                          <DishPrice dish={dish} className="text-(--pm-accent-text)" />
                        </div>
                        {dish.description ? (
                          <p lang={langOf(dish.description)} className="mt-1 text-sm text-muted-foreground">
                            {dish.description.text}
                          </p>
                        ) : null}
                        <AllergenList allergens={dish.allergens} texts={texts} className="mt-3" />
                      </div>
                      {dish.imageUrl ? (
                        <div data-dish-photo="" className="size-20 shrink-0 overflow-hidden rounded-md bg-muted">
                          <Image
                            src={dish.imageUrl}
                            alt=""
                            width={80}
                            height={80}
                            sizes="80px"
                            // La única precarga es el logo (spec §3.3.5); las fotos, diferidas.
                            loading="lazy"
                            className="size-full object-cover"
                          />
                        </div>
                      ) : null}
                    </article>
                  </li>
                ))}
              </ul>
            </section>
          ))
        )}
      </main>

      <footer className="mx-auto max-w-2xl px-4 pt-10 pb-[calc(2rem+env(safe-area-inset-bottom))] text-center sm:px-6">
        <AllergyNotice texts={texts} className="mb-6" />
        <a
          href="#carta"
          className="mt-2 inline-flex min-h-11 items-center rounded-md px-3 text-sm text-(--pm-primary-text) underline-offset-4 hover:underline focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:outline-none"
        >
          {own.backToTop}
        </a>
        {/* Pie «hecha con Cartela»: siempre lo último de la página (spec rediseno-v4 D9). */}
        <MadeWithCartela texts={texts} className="mt-4 border-t" />
      </footer>
    </MenuRoot>
  );
}
