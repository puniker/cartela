/*
 * Lógica pura de la pista de fichas de Deslizable: sin React ni DOM, para la isla y los tests.
 *
 * La pista es UNA sola fila con todos los platos de todas las categorías, en orden, más una
 * última ficha de cierre (aviso de alergias y pie). Así, pasar de la última ficha de una categoría
 * lleva a la primera de la siguiente sin código extra, también con el gesto nativo.
 * `counts[i]` es el número de platos de la categoría `i` (todas tienen al menos uno: `buildMenuView`
 * descarta las vacías).
 */

/**
 * Hash e `id` de la vista de lista (enlace profundo y entrada de historial). Vive aquí y no en la
 * isla: una constante exportada desde un módulo "use client" llega al servidor como referencia.
 */
export const LIST_HASH = "lista";

/** Posición de una ficha dentro de su categoría (1-based) o `null` en la ficha de cierre. */
export type DeckPosition = { category: number; current: number; total: number } | null;

/** Número total de fichas: los platos más la de cierre. */
export function slideCount(counts: readonly number[]): number {
  return counts.reduce((sum, n) => sum + n, 0) + 1;
}

/** Índice de la primera ficha de cada categoría. */
export function categoryStarts(counts: readonly number[]): number[] {
  const starts: number[] = [];
  let next = 0;
  for (const n of counts) {
    starts.push(next);
    next += n;
  }
  return starts;
}

/** Ajusta un índice al rango de fichas `[0, count - 1]`. */
export function clampIndex(index: number, count: number): number {
  if (count <= 0 || !Number.isFinite(index)) return 0;
  return Math.min(Math.max(Math.trunc(index), 0), count - 1);
}

/** Posición de la ficha `index` en su categoría; `null` en la ficha de cierre (o fuera de rango). */
export function positionAt(index: number, counts: readonly number[]): DeckPosition {
  let start = 0;
  for (let category = 0; category < counts.length; category++) {
    const total = counts[category] ?? 0;
    if (index >= start && index < start + total) return { category, current: index - start + 1, total };
    start += total;
  }
  return null;
}

/**
 * Categoría de la ficha `index` (la que marca la pestaña activa). En la ficha de cierre, la última
 * categoría; sin categorías, -1.
 */
export function categoryAt(index: number, counts: readonly number[]): number {
  return positionAt(index, counts)?.category ?? counts.length - 1;
}

/**
 * Ficha activa según el desplazamiento de la pista: todas las fichas miden lo mismo que la pista
 * (`width`), así que es la más cercana al borde izquierdo. Tolera `scrollLeft` negativo o
 * fraccionario (zoom, rebote de iOS).
 */
export function indexFromScroll(scrollLeft: number, width: number, count: number): number {
  if (!(width > 0)) return 0;
  return clampIndex(Math.round(Math.abs(scrollLeft) / width), count);
}

/**
 * Ficha de destino al soltar un arrastre con ratón: si se ha movido más de `threshold` px, la
 * siguiente o la anterior a la de partida; si no, vuelve a la de partida.
 */
export function dragTarget(startIndex: number, deltaX: number, count: number, threshold = 40): number {
  if (deltaX <= -threshold) return clampIndex(startIndex + 1, count);
  if (deltaX >= threshold) return clampIndex(startIndex - 1, count);
  return clampIndex(startIndex, count);
}

/** Segmentos del indicador: uno por plato hasta este máximo; con más, una barra continua. */
export const MAX_SEGMENTS = 20;

/** Tamaño del nombre del plato en la ficha según su longitud (los nombres largos no desbordan). */
export function nameScale(name: string): "xl" | "lg" | "md" {
  const length = [...name.trim()].length;
  if (length <= 16) return "xl";
  if (length <= 32) return "lg";
  return "md";
}

/** Número decorativo de la ficha sin foto: «01», «02»… «10». */
export function slideNumber(current: number): string {
  return String(current).padStart(2, "0");
}
