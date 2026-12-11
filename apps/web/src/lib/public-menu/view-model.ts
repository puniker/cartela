import { BASE_LANGUAGE, type AppLanguage } from "@cartela/shared/languages";

import { getTranslationWithSource } from "@/lib/i18n/translations";
import { getDishImageUrl } from "@/lib/api/files";

import { getMenuTexts } from "./menu-i18n";
import { formatMenuPrice } from "./price";
import type { AllergenCatalogEntry, PublicMenu } from "./types";

/** Texto localizado; `lang` es el idioma real del texto (≠ idioma de la carta si hubo fallback). */
export type LocalizedText = { text: string; lang: AppLanguage; isFallback: boolean };

export type AllergenView = { code: string; label: string; lang: AppLanguage; isFallback: boolean };

export type DishView = {
  id: string;
  name: LocalizedText;
  description: LocalizedText | null;
  price: string;
  isMarketPrice: boolean;
  imageUrl: string | null;
  allergens: AllergenView[];
};

export type CategoryView = {
  id: string;
  /** Ancla de la sección (`#cat-<id>`). */
  anchorId: string;
  name: LocalizedText;
  dishes: DishView[];
};

export type MenuView = {
  categories: CategoryView[];
  /** Hay al menos un texto mostrado en castellano por falta de traducción. */
  hasFallback: boolean;
};

function allergenLabel(entry: AllergenCatalogEntry | undefined, code: string, lang: AppLanguage): AllergenView {
  const own = entry?.texts[lang];
  if (own) return { code, label: own, lang, isFallback: false };
  // La tabla tiene los 8 idiomas obligatorios; esto es solo la red de seguridad.
  return { code, label: entry?.texts[BASE_LANGUAGE] ?? code, lang: BASE_LANGUAGE, isFallback: lang !== BASE_LANGUAGE };
}

/**
 * Prepara la carta para pintarla en `lang`: textos con fallback a castellano, precios
 * formateados, alérgenos en el orden oficial con su texto fijo y categorías vacías fuera.
 * (La API ya excluye platos no disponibles y categorías ocultas.)
 */
export function buildMenuView(
  menu: PublicMenu,
  lang: AppLanguage,
  allergenCatalog: readonly AllergenCatalogEntry[],
): MenuView {
  const t = getMenuTexts(lang);
  const catalogByCode = new Map(allergenCatalog.map((entry) => [entry.code, entry]));
  const order = new Map(allergenCatalog.map((entry, index) => [entry.code, index]));
  let hasFallback = false;

  const localize = (translations: PublicMenu["categories"][number]["translations"], field: "name" | "description") => {
    const value = getTranslationWithSource(translations, lang, field);
    if (!value.text) return null;
    if (value.isFallback) hasFallback = true;
    return value satisfies LocalizedText;
  };

  const categories: CategoryView[] = [];
  for (const category of menu.categories) {
    const dishes: DishView[] = [];
    for (const dish of category.dishes) {
      const name = localize(dish.translations, "name");
      if (!name) continue; // `es.name` es obligatorio en BD: un plato sin nombre no se puede mostrar.
      const allergens = [...dish.allergens]
        .sort((a, b) => (order.get(a) ?? Number.MAX_SAFE_INTEGER) - (order.get(b) ?? Number.MAX_SAFE_INTEGER))
        .map((code) => allergenLabel(catalogByCode.get(code), code, lang));
      dishes.push({
        id: dish.id,
        name,
        description: localize(dish.translations, "description"),
        price: formatMenuPrice(dish.price, t.marketPrice),
        isMarketPrice: dish.price === null,
        imageUrl: getDishImageUrl(dish.imagePath),
        allergens,
      });
    }
    if (dishes.length === 0) continue;

    const name = localize(category.translations, "name");
    if (!name) continue;
    categories.push({ id: category.id, anchorId: `cat-${category.id}`, name, dishes });
  }

  return { categories, hasFallback };
}
