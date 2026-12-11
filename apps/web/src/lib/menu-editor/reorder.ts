/**
 * Utilidades puras para reordenar listas (categorías y platos) con Subir/Bajar o arrastre.
 * `position` en base de datos = índice del array enviado a los endpoints de orden de la API (empieza en 0).
 */

export type MoveDirection = "up" | "down";

/** Devuelve una copia con el elemento de `from` movido a `to`. Índices fuera de rango → copia sin cambios. */
export function moveItem<T>(list: readonly T[], from: number, to: number): T[] {
  const copy = list.slice();
  if (from < 0 || from >= copy.length || to < 0 || to >= copy.length || from === to) return copy;
  const [item] = copy.splice(from, 1);
  copy.splice(to, 0, item as T);
  return copy;
}

/** Índice destino al mover un elemento una posición, o `null` si no se puede (extremos). */
export function targetIndex(length: number, index: number, direction: MoveDirection): number | null {
  if (index < 0 || index >= length) return null;
  const to = direction === "up" ? index - 1 : index + 1;
  return to < 0 || to >= length ? null : to;
}

/** Mueve el elemento con `id` una posición arriba o abajo. `null` si no existe o no se puede mover. */
export function moveById<T extends { id: string }>(
  list: readonly T[],
  id: string,
  direction: MoveDirection,
): { list: T[]; index: number } | null {
  const from = list.findIndex((item) => item.id === id);
  const to = targetIndex(list.length, from, direction);
  if (to === null) return null;
  return { list: moveItem(list, from, to), index: to };
}

/** Reordena `list` según `ids`. Los elementos que no estén en `ids` se quedan al final en su orden. */
export function applyOrder<T extends { id: string }>(list: readonly T[], ids: readonly string[]): T[] {
  const rank = new Map(ids.map((id, i) => [id, i] as const));
  return list
    .map((item, i) => ({ item, i, r: rank.get(item.id) }))
    .sort((a, b) => (a.r ?? ids.length + a.i) - (b.r ?? ids.length + b.i))
    .map(({ item }) => item);
}

/** Recalcula `position` (0..n-1) según el orden actual. */
export function withPositions<T extends { position: number }>(list: readonly T[]): T[] {
  return list.map((item, index) => (item.position === index ? item : { ...item, position: index }));
}

/** Comprueba que `ids` es una permutación exacta de los ids de `list` (sin duplicados ni extraños). */
export function isSameIdSet(list: readonly { id: string }[], ids: readonly string[]): boolean {
  if (list.length !== ids.length) return false;
  const set = new Set(ids);
  if (set.size !== ids.length) return false;
  return list.every((item) => set.has(item.id));
}

/** Texto para la región `aria-live` tras mover: "Croquetas, posición 2 de 7". */
export function positionAnnouncement(name: string, index: number, total: number): string {
  return `${name}, posición ${index + 1} de ${total}`;
}
