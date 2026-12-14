import type { AppLanguage } from "@cartela/shared/languages";

/**
 * Plato de muestra de la sección «Idiomas» (diseño 03): el mismo bacalao en cuatro idiomas.
 * Los textos del alérgeno son los del catálogo (`V2__seed_catalogs.sql`, `fish`); los del plato,
 * los del diseño.
 */
export type SampleDishTranslation = {
  lang: Extract<AppLanguage, "es" | "en" | "fr" | "eu">;
  /** Código visible (ES, EN…). */
  code: string;
  /** Nombre del idioma en castellano, para el nombre accesible de la pestaña. */
  languageName: string;
  name: string;
  description: string;
  allergen: string;
};

export const SAMPLE_DISH_PRICE = "18,50 €";

export const SAMPLE_DISH: readonly SampleDishTranslation[] = [
  {
    lang: "es",
    code: "ES",
    languageName: "Castellano",
    name: "Bacalao al pil-pil",
    description: "Lomo de bacalao confitado en aceite de oliva, ajo y guindilla.",
    allergen: "Pescado",
  },
  {
    lang: "en",
    code: "EN",
    languageName: "Inglés",
    name: "Cod pil-pil",
    description: "Cod loin slow-cooked in olive oil with garlic and chilli.",
    allergen: "Fish",
  },
  {
    lang: "fr",
    code: "FR",
    languageName: "Francés",
    name: "Morue au pil-pil",
    description: "Dos de morue confit à l’huile d’olive, ail et piment.",
    allergen: "Poisson",
  },
  {
    lang: "eu",
    code: "EU",
    languageName: "Euskera",
    name: "Bakailaoa pil-pilean",
    description: "Oliba-olioan konfitatutako bakailao-solomoa, baratxuri eta pipermin.",
    allergen: "Arraina",
  },
];
