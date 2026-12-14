import type { AppLanguage } from "@cartela/shared/languages";

import type { CategoryKind } from "@/lib/public-menu/category-icons";
import type { MenuTexts } from "@/lib/public-menu/menu-i18n";
import type { LocalizedText } from "@/lib/public-menu/view-model";

/*
 * Ayudas puras para los textos de la carta (specs/plantillas-carta-v2/spec.md §3.4).
 * Sin React: se usan en componentes de servidor, en islas y en tests.
 */

/**
 * Atributo `lang` de un texto: solo cuando no está en el idioma de la carta (fallback a
 * castellano); `undefined` si coincide, para no repetir el `lang` de la raíz.
 */
export function langOf(text: Pick<LocalizedText, "lang" | "isFallback">): AppLanguage | undefined {
  return text.isFallback ? text.lang : undefined;
}

/**
 * Rellena los huecos `{clave}` de un texto fijo (`{n}`, `{current}`, `{total}`, `{name}`). Los
 * huecos sin valor se quedan tal cual. Texto plano: React lo escapa al pintarlo.
 */
export function fillText(template: string, vars: Readonly<Record<string, string | number>>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => (key in vars ? String(vars[key]) : match));
}

/** «1 plato» / «7 platos» (o bebidas, según el tipo de la categoría). */
export function dishCount(
  texts: Pick<MenuTexts, "dishCountOne" | "dishCountOther" | "drinkCountOne" | "drinkCountOther">,
  n: number,
  kind: CategoryKind = "food",
): string {
  if (kind === "drink") return n === 1 ? texts.drinkCountOne : fillText(texts.drinkCountOther, { n });
  return n === 1 ? texts.dishCountOne : fillText(texts.dishCountOther, { n });
}

/** Iniciales para el monograma del local sin logo («Casa Lucía» → «CL»; una palabra → su inicial). */
export function monogram(name: string): string {
  const words = name
    .split(/\s+/)
    .map((word) => word.replace(/^[^\p{L}\p{N}]+/u, ""))
    .filter((word) => word.length > 0);
  const significant = words.filter((word) => !/^(de|del|la|las|el|los|y|i|e|the|da|do)$/i.test(word));
  const pick = (significant.length > 0 ? significant : words).slice(0, 2);
  return pick.map((word) => [...word][0]!.toLocaleUpperCase("es")).join("");
}
