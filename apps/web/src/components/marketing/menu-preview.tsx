import type { AllergenCode } from "@cartela/shared/allergens";

import { AllergenIcon } from "@/components/allergens";
import { LanguageFlag } from "@/components/flags";
import { cn } from "@/lib/utils";

/**
 * Mini carta del hero dentro de un mockup de teléfono, en HTML/CSS (design/landing.md §1).
 * Solo usa tokens de shadcn, así que sigue el tema claro u oscuro de la página.
 * Decorativa: el texto del hero cuenta lo mismo, así que se oculta a lectores de pantalla.
 */
type PreviewDish = {
  name: string;
  description: string;
  price: string;
  allergens: readonly { code: AllergenCode; label: string }[];
};

const DISHES: readonly PreviewDish[] = [
  {
    name: "Gilda",
    description: "Anchovy, olive and guindilla pepper.",
    price: "2,50 €",
    allergens: [
      { code: "fish", label: "Fish" },
      { code: "sulphites", label: "Sulphites" },
    ],
  },
  {
    name: "Ham croquettes",
    description: "Six homemade croquettes.",
    price: "9 €",
    allergens: [
      { code: "gluten", label: "Gluten" },
      { code: "milk", label: "Milk" },
      { code: "eggs", label: "Eggs" },
    ],
  },
];

const CATEGORIES = ["Pintxos", "Raciones", "Drinks"];

const PREVIEW_LANGS = ["es", "eu", "en", "fr"] as const;
const ACTIVE_LANG = "en";

export function MenuPreview() {
  return (
    <div aria-hidden="true" role="presentation" className="relative mx-auto w-full max-w-[18.5rem]">
      {/* Halo suave detrás del teléfono. */}
      <div className="absolute -inset-6 -z-10 rounded-[3rem] bg-muted/60 blur-2xl" />
      {/* Carcasa */}
      <div className="rounded-[2.75rem] border bg-muted p-2 shadow-xl ring-1 ring-border">
        {/* Pantalla */}
        <div className="overflow-hidden rounded-[2.25rem] border bg-background">
          <div className="flex justify-center pt-2">
            <span className="h-5 w-20 rounded-full bg-foreground dark:bg-background" />
          </div>
          <div className="flex flex-col gap-2 border-b px-4 pt-3 pb-3">
            {/* Fila de banderas, como en la carta real (activo: borde y fondo accent). */}
            <ul className="flex gap-1">
              {PREVIEW_LANGS.map((code) => (
                <li
                  key={code}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-md border px-1.5 py-1 text-xs font-medium",
                    code === ACTIVE_LANG
                      ? "border-foreground bg-accent text-accent-foreground"
                      : "border-transparent text-muted-foreground",
                  )}
                >
                  <LanguageFlag code={code} className="h-3 w-4.5" />
                  {code.toUpperCase()}
                </li>
              ))}
            </ul>
            <p className="text-base font-semibold tracking-tight">Bar Txoko</p>
          </div>

          <ul className="flex gap-1.5 px-4 py-3">
            {CATEGORIES.map((category, index) => (
              <li
                key={category}
                className={cn(
                  "rounded-full px-3 py-1 text-xs font-medium",
                  index === 0 ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground",
                )}
              >
                {category}
              </li>
            ))}
          </ul>

          <div className="px-4 pb-6">
            <p className="text-sm font-semibold">Pintxos</p>
            <ul className="mt-2 space-y-2.5">
              {DISHES.map((dish) => (
                <li key={dish.name} className="rounded-xl border bg-card p-3 text-card-foreground shadow-xs">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="text-sm font-medium">{dish.name}</p>
                    <p className="text-sm font-medium whitespace-nowrap tabular-nums">{dish.price}</p>
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">{dish.description}</p>
                  <ul className="mt-2.5 flex flex-wrap gap-1">
                    {dish.allergens.map((allergen) => (
                      <li
                        key={allergen.code}
                        className="inline-flex items-center gap-1 rounded-md border bg-muted px-1.5 py-0.5 text-[0.6875rem] font-medium text-muted-foreground"
                      >
                        <AllergenIcon code={allergen.code} className="size-3.5 shrink-0" />
                        {allergen.label}
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
            <div className="mt-3 h-14 rounded-xl border border-dashed bg-muted/40" />
          </div>
        </div>
      </div>
    </div>
  );
}
