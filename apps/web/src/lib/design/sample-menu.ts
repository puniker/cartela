/**
 * Carta de ejemplo para la vista previa de Diseño (`/vista-previa`) cuando la carta real del
 * negocio está vacía: sin categorías visibles con platos (agotados incluidos). Así el admin ve cómo
 * queda la plantilla aunque aún no haya creado nada. Puro: lo usa la página en el servidor.
 *
 * - Textos en los 8 idiomas (eu y gl pendientes de revisión nativa, como el resto de la carta),
 *   filtrados por los idiomas activos del negocio, igual que hace la API pública.
 * - Alérgenos con los códigos del catálogo fijo (sus textos salen del catálogo, nunca de aquí).
 * - Sin fotos: no hay imágenes estáticas adecuadas en `public/` y `next/image` rechaza dominios
 *   externos. Todas las plantillas tienen diseño propio sin foto.
 * - El negocio (nombre, logo, ubicación, idiomas y diseño) es el real.
 */
import type { AllergenCode } from "@cartela/shared/allergens";
import { BASE_LANGUAGE, type AppLanguage } from "@cartela/shared/languages";
import { filterTranslations } from "@cartela/shared/translations";

import type { Translations } from "@/lib/i18n/translations";
import type { PublicMenu, PublicMenuBusiness, PublicMenuCategory } from "@/lib/public-menu/types";

/** Prefijo de los ids de la carta de ejemplo (anclas `#cat-ejemplo-…`). */
export const SAMPLE_ID_PREFIX = "ejemplo-";

type Names = Record<AppLanguage, string>;

type SampleDish = {
  name: Names;
  description?: Names;
  /** EUR; `null` = «Según mercado». */
  price: number | null;
  allergens: AllergenCode[];
};

type SampleCategory = { key: string; name: Names; dishes: SampleDish[] };

const SAMPLE: readonly SampleCategory[] = [
  {
    key: "para-picar",
    name: {
      es: "Para picar",
      eu: "Mokadutxoak",
      ca: "Per picar",
      gl: "Para picar",
      en: "To share",
      fr: "À partager",
      de: "Zum Teilen",
      it: "Da condividere",
    },
    dishes: [
      {
        name: {
          es: "Croquetas caseras",
          eu: "Etxeko kroketak",
          ca: "Croquetes casolanes",
          gl: "Croquetas caseiras",
          en: "Homemade croquettes",
          fr: "Croquettes maison",
          de: "Hausgemachte Kroketten",
          it: "Crocchette fatte in casa",
        },
        description: {
          es: "De jamón ibérico, 6 unidades.",
          eu: "Urdaiazpiko iberikozkoak, 6 ale.",
          ca: "De pernil ibèric, 6 unitats.",
          gl: "De xamón ibérico, 6 unidades.",
          en: "Iberian ham, 6 pieces.",
          fr: "Au jambon ibérique, 6 pièces.",
          de: "Mit iberischem Schinken, 6 Stück.",
          it: "Di prosciutto iberico, 6 pezzi.",
        },
        price: 8.5,
        allergens: ["gluten", "eggs", "milk"],
      },
      {
        name: {
          es: "Patatas bravas",
          eu: "Patata brabak",
          ca: "Patates braves",
          gl: "Patacas bravas",
          en: "Patatas bravas",
          fr: "Patatas bravas",
          de: "Patatas bravas",
          it: "Patatas bravas",
        },
        description: {
          es: "Con salsa brava y alioli.",
          eu: "Saltsa brabarekin eta alioliarekin.",
          ca: "Amb salsa brava i allioli.",
          gl: "Con salsa brava e allada.",
          en: "With spicy brava sauce and aioli.",
          fr: "Sauce brava épicée et aïoli.",
          de: "Mit scharfer Brava-Soße und Aioli.",
          it: "Con salsa brava piccante e aioli.",
        },
        price: 6,
        allergens: ["eggs"],
      },
      {
        name: {
          es: "Pulpo a la gallega",
          eu: "Olagarroa galiziar erara",
          ca: "Pop a la gallega",
          gl: "Polbo á feira",
          en: "Galician-style octopus",
          fr: "Poulpe à la galicienne",
          de: "Pulpo nach galicischer Art",
          it: "Polpo alla galiziana",
        },
        description: {
          es: "Con cachelos, pimentón y aceite de oliva.",
          eu: "Patata egosiekin, piperrautsarekin eta oliba-olioarekin.",
          ca: "Amb patates, pebre vermell i oli d'oliva.",
          gl: "Con cachelos, pemento e aceite de oliva.",
          en: "With boiled potatoes, paprika and olive oil.",
          fr: "Pommes de terre, paprika et huile d'olive.",
          de: "Mit Kartoffeln, Paprika und Olivenöl.",
          it: "Con patate, paprika e olio d'oliva.",
        },
        price: null,
        allergens: ["molluscs"],
      },
    ],
  },
  {
    key: "principales",
    name: {
      es: "Principales",
      eu: "Plater nagusiak",
      ca: "Plats principals",
      gl: "Pratos principais",
      en: "Mains",
      fr: "Plats",
      de: "Hauptgerichte",
      it: "Secondi",
    },
    dishes: [
      {
        name: {
          es: "Merluza a la plancha",
          eu: "Legatza plantxan",
          ca: "Lluç a la planxa",
          gl: "Pescada á prancha",
          en: "Grilled hake",
          fr: "Merlu à la plancha",
          de: "Gegrillter Seehecht",
          it: "Nasello alla piastra",
        },
        description: {
          es: "Con verduras de temporada.",
          eu: "Sasoiko barazkiekin.",
          ca: "Amb verdures de temporada.",
          gl: "Con verduras da tempada.",
          en: "With seasonal vegetables.",
          fr: "Avec des légumes de saison.",
          de: "Mit Gemüse der Saison.",
          it: "Con verdure di stagione.",
        },
        price: 16.5,
        allergens: ["fish"],
      },
      {
        name: {
          es: "Risotto de setas",
          eu: "Perretxiko-risottoa",
          ca: "Risotto de bolets",
          gl: "Risotto de cogomelos",
          en: "Mushroom risotto",
          fr: "Risotto aux champignons",
          de: "Pilzrisotto",
          it: "Risotto ai funghi",
        },
        description: {
          es: "Arroz cremoso con setas y parmesano.",
          eu: "Arroz krematsua perretxikoekin eta parmesanoarekin.",
          ca: "Arròs cremós amb bolets i parmesà.",
          gl: "Arroz cremoso con cogomelos e parmesano.",
          en: "Creamy rice with mushrooms and parmesan.",
          fr: "Riz crémeux aux champignons et parmesan.",
          de: "Cremiger Reis mit Pilzen und Parmesan.",
          it: "Riso cremoso con funghi e parmigiano.",
        },
        price: 13.5,
        allergens: ["milk", "celery", "sulphites"],
      },
    ],
  },
  {
    key: "postres",
    name: {
      es: "Postres",
      eu: "Postreak",
      ca: "Postres",
      gl: "Sobremesas",
      en: "Desserts",
      fr: "Desserts",
      de: "Desserts",
      it: "Dolci",
    },
    dishes: [
      {
        name: {
          es: "Tarta de queso",
          eu: "Gazta-tarta",
          ca: "Pastís de formatge",
          gl: "Torta de queixo",
          en: "Cheesecake",
          fr: "Gâteau au fromage",
          de: "Käsekuchen",
          it: "Torta al formaggio",
        },
        description: {
          es: "Al horno, cremosa por dentro.",
          eu: "Labean egina, barrutik krematsua.",
          ca: "Al forn, cremós per dins.",
          gl: "Ao forno, cremosa por dentro.",
          en: "Baked, creamy in the middle.",
          fr: "Cuit au four, crémeux à cœur.",
          de: "Gebacken, innen cremig.",
          it: "Cotta al forno, cremosa dentro.",
        },
        price: 5.5,
        allergens: ["gluten", "eggs", "milk"],
      },
      {
        name: {
          es: "Flan casero",
          eu: "Etxeko flana",
          ca: "Flam casolà",
          gl: "Flan caseiro",
          en: "Homemade flan",
          fr: "Flan maison",
          de: "Hausgemachter Flan",
          it: "Flan fatto in casa",
        },
        price: 4.5,
        allergens: ["eggs", "milk"],
      },
    ],
  },
  {
    key: "bebidas",
    name: {
      es: "Bebidas",
      eu: "Edariak",
      ca: "Begudes",
      gl: "Bebidas",
      en: "Drinks",
      fr: "Boissons",
      de: "Getränke",
      it: "Bevande",
    },
    dishes: [
      {
        name: {
          es: "Vermut de la casa",
          eu: "Etxeko bermuta",
          ca: "Vermut de la casa",
          gl: "Vermú da casa",
          en: "House vermouth",
          fr: "Vermouth maison",
          de: "Hauswermut",
          it: "Vermut della casa",
        },
        description: {
          es: "Con naranja y aceituna.",
          eu: "Laranjarekin eta olibarekin.",
          ca: "Amb taronja i oliva.",
          gl: "Con laranxa e oliva.",
          en: "With orange and olive.",
          fr: "Avec orange et olive.",
          de: "Mit Orange und Olive.",
          it: "Con arancia e oliva.",
        },
        price: 3.5,
        allergens: ["sulphites"],
      },
      {
        name: {
          es: "Agua mineral",
          eu: "Ur minerala",
          ca: "Aigua mineral",
          gl: "Auga mineral",
          en: "Mineral water",
          fr: "Eau minérale",
          de: "Mineralwasser",
          it: "Acqua minerale",
        },
        price: 2,
        allergens: [],
      },
    ],
  },
];

function translationsOf(name: Names, description: Names | undefined, languages: readonly AppLanguage[]): Translations {
  const all: Translations = {};
  for (const lang of Object.keys(name) as AppLanguage[]) {
    all[lang] = description ? { name: name[lang], description: description[lang] } : { name: name[lang] };
  }
  return filterTranslations(all, languages);
}

/**
 * La carta no tiene nada que mostrar: ninguna categoría con platos. Recibe la carta ya adaptada
 * (`toPreviewPublicMenu`: solo categorías visibles, con sus platos, también los agotados).
 */
export function isMenuEmpty(menu: PublicMenu): boolean {
  return menu.categories.every((category) => category.dishes.length === 0);
}

/** Carta de ejemplo con el negocio real, en sus idiomas activos (siempre con `es`). */
export function buildSampleMenu(business: PublicMenuBusiness): PublicMenu {
  const languages: AppLanguage[] = business.enabledLanguages.includes(BASE_LANGUAGE)
    ? business.enabledLanguages
    : [BASE_LANGUAGE, ...business.enabledLanguages];

  const categories: PublicMenuCategory[] = SAMPLE.map((category, categoryIndex) => ({
    id: `${SAMPLE_ID_PREFIX}${category.key}`,
    position: categoryIndex,
    translations: translationsOf(category.name, undefined, languages),
    dishes: category.dishes.map((dish, dishIndex) => ({
      id: `${SAMPLE_ID_PREFIX}${category.key}-${dishIndex + 1}`,
      position: dishIndex,
      price: dish.price,
      imagePath: null,
      translations: translationsOf(dish.name, dish.description, languages),
      allergens: [...dish.allergens],
    })),
  }));

  return { business, categories };
}

/**
 * La carta para la vista previa: la real si tiene algo que mostrar y, si no, la de ejemplo
 * (`sample: true`, el panel lo avisa).
 */
export function previewMenuOrSample(menu: PublicMenu): { menu: PublicMenu; sample: boolean } {
  return isMenuEmpty(menu) ? { menu: buildSampleMenu(menu.business), sample: true } : { menu, sample: false };
}
