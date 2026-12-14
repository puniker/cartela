"use client";

import { BASE_LANGUAGE, type AppLanguage } from "@cartela/shared/languages";
import { LanguagesIcon } from "lucide-react";

import { AllergenIcon } from "@/components/allergens/allergen-icon";
import { formatPrice, parsePriceInput } from "@/lib/format";
import { getMenuTexts } from "@/lib/public-menu/menu-i18n";
import type { DishFormValues } from "@/lib/menu-editor/dish-form";
import type { AllergenOption } from "@/lib/menu-editor/types";

/**
 * «Así se ve en la carta» (lateral del editor, diseño eVTMn): tarjeta estática del plato al
 * estilo de la plantilla Mantel en el idioma de la pestaña activa, con lo que se está
 * escribiendo (sin guardar). Lo que falta en ese idioma sale en castellano con el aviso de la
 * carta, igual que verá el cliente. Los alérgenos, con su texto oficial en ese idioma.
 */
export function DishPreview({
  values,
  lang,
  allergens,
}: {
  values: DishFormValues;
  lang: AppLanguage;
  allergens: readonly AllergenOption[];
}) {
  const texts = getMenuTexts(lang);
  const base = values.translations[BASE_LANGUAGE];
  const own = values.translations[lang];
  const name = own.name.trim() || base.name.trim();
  const description = own.description.trim() || base.description.trim();
  const nameFallback = lang !== BASE_LANGUAGE && !own.name.trim() && Boolean(base.name.trim());
  const descriptionFallback = lang !== BASE_LANGUAGE && !own.description.trim() && Boolean(base.description.trim());
  const parsed = values.marketPrice ? null : parsePriceInput(values.price);
  const price = values.marketPrice ? texts.marketPrice : parsed?.ok ? formatPrice(parsed.value) : null;
  const selected = allergens.filter((a) => values.allergens.includes(a.code));

  return (
    <section aria-labelledby="plato-vista-previa" className="flex flex-col gap-4 rounded-lg border bg-card p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 id="plato-vista-previa" className="font-display text-lg leading-tight font-bold">
          Así se ve en la carta
        </h2>
        <span className="text-[13px] font-extrabold text-primary uppercase">
          <span className="sr-only">Idioma: </span>
          {lang}
        </span>
      </div>

      {name ? (
        <div lang={lang} className="flex flex-col gap-1.5 rounded-md border p-4">
          <div className="flex items-baseline gap-2">
            <span lang={nameFallback ? "es" : lang} className="min-w-0 font-serif text-[17px] leading-snug font-bold">
              {name}
            </span>
            <span aria-hidden="true" className="min-w-4 flex-1 border-b-2 border-dotted border-border-strong" />
            {price ? <span className="shrink-0 text-[15px] font-bold tabular-nums">{price}</span> : null}
          </div>
          {nameFallback || descriptionFallback ? (
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground italic">
              <LanguagesIcon aria-hidden="true" className="size-3.5 shrink-0" />
              {texts.untranslatedItem}
            </p>
          ) : null}
          {description ? (
            <p lang={descriptionFallback ? "es" : lang} className="text-sm text-muted-foreground">
              {description}
            </p>
          ) : null}
          {selected.length > 0 ? (
            <ul aria-label={texts.allergens} className="mt-1 flex flex-wrap gap-1.5">
              {selected.map((a) => (
                <li key={a.code} className="inline-flex h-6.5 items-center gap-1 rounded-full border px-2 text-xs font-semibold">
                  <AllergenIcon code={a.code} className="size-3.5 shrink-0" />
                  {a.texts[lang] ?? a.label}
                </li>
              ))}
            </ul>
          ) : null}
          {!values.isAvailable ? (
            <p lang="es" className="text-xs font-bold text-muted-foreground">
              Agotado: ahora no sale en la carta.
            </p>
          ) : null}
        </div>
      ) : (
        <p className="text-[13px] text-muted-foreground">Escribe el nombre y el precio para ver cómo queda en tu carta.</p>
      )}

      {name ? (
        <p className="text-xs text-muted-foreground">Vista aproximada de la carta. Cambia el idioma con las pestañas.</p>
      ) : null}
    </section>
  );
}
