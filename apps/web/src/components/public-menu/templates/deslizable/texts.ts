import { BASE_LANGUAGE, type AppLanguage } from "@cartela/shared/languages";

/**
 * Textos propios de Deslizable (specs/plantillas-carta-v2/spec.md §3.3.7), en los 8 idiomas y con
 * fallback a castellano. Los comunes (Anterior, Siguiente, «{current} de {total}», Ver en lista…)
 * están en `MenuTexts`. Pendiente de revisión nativa en eu y gl, como el resto de la carta.
 */
export type DeslizableTexts = {
  /** `aria-roledescription` del carrusel de fichas. */
  carousel: string;
  /** `aria-roledescription` de cada ficha. */
  slide: string;
  /** `aria-label` del carrusel. */
  deck: string;
  /** Etiqueta de cada ficha de plato, con `{current}` y `{total}` (`fillText`). */
  dishPosition: string;
  /** Título de la última ficha (aviso de alergias y pie) y del indicador cuando está activa. */
  end: string;
  /** Enlace de la última ficha a la primera. */
  restart: string;
};

export const DESLIZABLE_TEXTS: Readonly<Record<AppLanguage, DeslizableTexts>> = {
  es: {
    carousel: "carrusel",
    slide: "ficha",
    deck: "Platos",
    dishPosition: "Plato {current} de {total}",
    end: "Fin de la carta",
    restart: "Volver al principio",
  },
  eu: {
    carousel: "karrusela",
    slide: "fitxa",
    deck: "Platerak",
    dishPosition: "Platera: {current} / {total}",
    end: "Kartaren amaiera",
    restart: "Hasierara itzuli",
  },
  ca: {
    carousel: "carrusel",
    slide: "fitxa",
    deck: "Plats",
    dishPosition: "Plat {current} de {total}",
    end: "Fi de la carta",
    restart: "Torna al principi",
  },
  gl: {
    carousel: "carrusel",
    slide: "ficha",
    deck: "Pratos",
    dishPosition: "Prato {current} de {total}",
    end: "Fin da carta",
    restart: "Volver ao principio",
  },
  en: {
    carousel: "carousel",
    slide: "card",
    deck: "Dishes",
    dishPosition: "Dish {current} of {total}",
    end: "End of the menu",
    restart: "Back to the start",
  },
  fr: {
    carousel: "carrousel",
    slide: "fiche",
    deck: "Plats",
    dishPosition: "Plat {current} sur {total}",
    end: "Fin de la carte",
    restart: "Revenir au début",
  },
  de: {
    carousel: "Karussell",
    slide: "Karte",
    deck: "Gerichte",
    dishPosition: "Gericht {current} von {total}",
    end: "Ende der Speisekarte",
    restart: "Zurück zum Anfang",
  },
  it: {
    carousel: "carosello",
    slide: "scheda",
    deck: "Piatti",
    dishPosition: "Piatto {current} di {total}",
    end: "Fine del menù",
    restart: "Torna all'inizio",
  },
};

/** Textos de Deslizable en `lang`, con fallback a castellano. */
export function getDeslizableTexts(lang: AppLanguage): DeslizableTexts {
  return DESLIZABLE_TEXTS[lang] ?? DESLIZABLE_TEXTS[BASE_LANGUAGE];
}
