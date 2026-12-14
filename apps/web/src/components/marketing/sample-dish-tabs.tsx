"use client";

import { Tabs } from "radix-ui";

import { SAMPLE_DISH, SAMPLE_DISH_PRICE } from "./sample-dish";
import { LanguageCode, SampleAllergenChip } from "./sample-dish-card";

/**
 * «Idiomas» en móvil (diseño 03, «Plato»): una sola tarjeta con pestañas ES / EN / FR / EU que
 * cambian el idioma del plato. Pestañas de Radix (flechas del teclado, `aria-selected`). Cada
 * pestaña se ve de 44 × 32 (la pastilla es el `::before`), pero el botón mide 44 × 44 (objetivo
 * táctil real); el margen negativo evita que la fila crezca.
 */
export function SampleDishTabs() {
  return (
    <Tabs.Root defaultValue="en" className="flex flex-col gap-2.5 rounded-[20px] border bg-card p-5">
      <Tabs.List aria-label="Idioma del plato" className="flex gap-1.5">
        {SAMPLE_DISH.map((dish) => (
          <Tabs.Trigger
            key={dish.lang}
            value={dish.lang}
            className="relative -my-1.5 inline-flex h-11 w-11 cursor-pointer items-center justify-center text-[13px] font-extrabold text-muted-foreground transition-colors outline-none before:absolute before:inset-x-0 before:top-1.5 before:h-8 before:rounded-sm before:bg-muted before:transition-colors hover:text-foreground focus-visible:before:ring-[3px] focus-visible:before:ring-ring focus-visible:before:ring-offset-2 data-[state=active]:text-primary-foreground data-[state=active]:before:bg-primary"
          >
            <span className="relative">
              <LanguageCode dish={dish} />
            </span>
          </Tabs.Trigger>
        ))}
      </Tabs.List>
      {SAMPLE_DISH.map((dish) => (
        <Tabs.Content key={dish.lang} value={dish.lang} lang={dish.lang} className="flex flex-col gap-2.5">
          <h3 className="font-display text-[22px] leading-tight font-bold">
            {dish.name} · <span className="tabular-nums">{SAMPLE_DISH_PRICE}</span>
          </h3>
          <p className="text-[15px] leading-[23px] text-muted-foreground">{dish.description}</p>
          <SampleAllergenChip label={dish.allergen} />
        </Tabs.Content>
      ))}
    </Tabs.Root>
  );
}
