import { cn } from "@/lib/utils";

import { SAMPLE_DISH, SAMPLE_DISH_PRICE } from "./sample-dish";
import { LanguageCode, SampleAllergenChip } from "./sample-dish-card";
import { SampleDishTabs } from "./sample-dish-tabs";
import { Container, SECTION_PADDING, SectionHeader } from "./section";

/**
 * «Idiomas»: el mismo plato en cuatro idiomas. Desde 768 px, cuatro tarjetas (2 × 2 hasta 1280 px);
 * en móvil, una tarjeta con pestañas de idioma (`SampleDishTabs`).
 */
export function LanguagesSection() {
  return (
    <section id="idiomas" aria-labelledby="idiomas-title">
      <Container className={cn("flex flex-col gap-3.5 md:gap-10", SECTION_PADDING)}>
        <SectionHeader
          titleId="idiomas-title"
          eyebrow="Idiomas"
          title="Un plato, ocho idiomas"
          description="El cliente abre la carta en el idioma de su móvil. Si un plato no está traducido, lo ve en castellano: nunca una página en blanco."
        />
        <div className="md:hidden">
          <SampleDishTabs />
        </div>
        <ul aria-label="El mismo plato en cuatro idiomas" className="hidden gap-5 md:grid md:grid-cols-2 xl:grid-cols-4">
          {SAMPLE_DISH.map((dish, index) => (
            <li key={dish.lang} lang={dish.lang} className="flex flex-col gap-3 rounded-[24px] border bg-card p-6">
              <div className="flex items-center gap-2">
                <span
                  className={cn(
                    "rounded-sm px-2.5 py-1 text-[13px] leading-none font-extrabold",
                    index === 0 ? "bg-primary text-primary-foreground" : "bg-primary-soft text-on-primary-soft",
                  )}
                >
                  <LanguageCode dish={dish} />
                </span>
                <span className="ml-auto text-[15px] font-bold tabular-nums">{SAMPLE_DISH_PRICE}</span>
              </div>
              <h3 className="font-display text-[22px] leading-[25px] font-bold">{dish.name}</h3>
              <p className="text-[15px] leading-[23px] text-muted-foreground">{dish.description}</p>
              <SampleAllergenChip label={dish.allergen} className="mt-auto" />
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}
