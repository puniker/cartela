/**
 * Miniaturas estáticas de las plantillas «Próximamente» (spec rediseno-v4 D5 y D6): Pizarra,
 * Terraza, Vermut y Mercado están en el catálogo como `is_premium` pero no tienen diseño ni
 * manifiesto, así que la galería de «Diseño de la carta» las pinta con un esquema fijo
 * (Pencil, «Panel · Diseño de la carta», «Plantillas próximas»).
 *
 * Los colores son la paleta de cada plantilla (como la `ground` de un manifiesto): excepción de
 * hex documentada junto a las muestras de los selectores (design/sistema-visual.md §3.1).
 * Un id premium que no esté aquí usa la miniatura genérica.
 */

/** Esquema de la miniatura: lista con precios, foto arriba o filas sobre color. */
export type ComingSoonLayout = "list" | "photo" | "rows";

export type ComingSoonThumbnail = {
  layout: ComingSoonLayout;
  /** Fondo de la miniatura. */
  background: string;
  /** Títulos y líneas principales. */
  ink: string;
  /** Líneas secundarias (precios, descripciones). */
  soft: string;
  /** Bloque de la «foto» (solo `photo`). */
  photo?: string;
};

export const COMING_SOON_THUMBNAILS: Readonly<Record<string, ComingSoonThumbnail>> = {
  pizarra: { layout: "list", background: "#22352B", ink: "#F2EEE3", soft: "#F2EEE3AA" },
  terraza: { layout: "photo", background: "#E6F1FA", ink: "#1F4E79", soft: "#1F4E7999", photo: "#9CC3DE" },
  vermut: { layout: "rows", background: "#6B1F2A", ink: "#F6E7E1", soft: "#F6E7E1AA" },
  mercado: { layout: "photo", background: "#F3E7D3", ink: "#5B3A1E", soft: "#5B3A1E99", photo: "#D9B98C" },
};

/** Miniatura estática de una plantilla «Próximamente», o `null` (→ genérica). */
export function comingSoonThumbnail(id: string): ComingSoonThumbnail | null {
  return Object.hasOwn(COMING_SOON_THUMBNAILS, id) ? COMING_SOON_THUMBNAILS[id]! : null;
}
