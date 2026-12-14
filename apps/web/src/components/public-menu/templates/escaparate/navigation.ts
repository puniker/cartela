/*
 * Estado de navegación de Escaparate (specs/plantillas-carta-v2/spec.md §7.2), puro y sin DOM:
 * lo usan la plantilla (ids y anclas del HTML del servidor) y la isla `EscaparateNav`.
 *
 * El estado vive en el hash: `#c-<categoría>` abre la categoría y `#p-<plato>` la ficha del
 * plato (encima de su categoría). Sin JS funciona con anclas y `:target`; con la isla, cada
 * apertura empuja una entrada de historial y el «atrás» del navegador la cierra.
 */

const CATEGORY_PREFIX = "c-";
const DISH_PREFIX = "p-";

/** Clave propia en `history.state` (Next añade la suya, `__NA`, y la conserva). */
export const HISTORY_KEY = "cartelaEscaparate";

/** Profundidad máxima de la pila (portada → categoría → ficha); corta ciclos de datos corruptos. */
const MAX_DEPTH = 4;

/** Id de la vista a pantalla completa de una categoría (`c-<id>`). */
export function categoryViewId(categoryId: string): string {
  return `${CATEGORY_PREFIX}${categoryId}`;
}

/** Id de la ficha de un plato (`p-<id>`). */
export function dishViewId(dishId: string): string {
  return `${DISH_PREFIX}${dishId}`;
}

/** Ancla de la tarjeta de una categoría en la portada (destino de «Volver» sin JS). */
export function cardAnchorId(categoryId: string): string {
  return `k-${categoryId}`;
}

/** Ancla de la fila de un plato en la portada (carta de una sola categoría, destino de «Cerrar» sin JS). */
export function rowAnchorId(dishId: string): string {
  return `r-${dishId}`;
}

/** Id del título de una vista (`aria-labelledby` y destino del foco al abrir). */
export function viewTitleId(viewId: string): string {
  return `${viewId}-t`;
}

/** Hash de una vista (`#c-…`) o `""` para la portada. */
export function viewHash(viewId: string | null): string {
  return viewId ? `#${viewId}` : "";
}

/**
 * Vista de un hash (`#c-…` o `#p-…`), o `null` si el hash no es de una vista (portada).
 * No comprueba que exista: eso lo hace `viewChain` con el DOM.
 */
export function viewIdFromHash(hash: string): string | null {
  let raw = hash.startsWith("#") ? hash.slice(1) : hash;
  try {
    raw = decodeURIComponent(raw);
  } catch {
    return null;
  }
  return /^[cp]-[A-Za-z0-9_-]{1,80}$/.test(raw) ? raw : null;
}

/**
 * Pila de vistas abiertas para la vista `top`, de abajo arriba (`["c-1", "p-7"]`).
 * `parentOf(id)` devuelve la vista padre (`null` = la portada) o `undefined` si la vista no
 * existe. Una vista inexistente en cualquier punto de la cadena (hash antiguo, plato borrado,
 * plantilla vuelta a montar en la vista previa) deja la portada: `[]`.
 */
export function viewChain(
  top: string | null,
  parentOf: (viewId: string) => string | null | undefined,
): string[] {
  const chain: string[] = [];
  let id = top;
  while (id) {
    if (chain.includes(id) || chain.length >= MAX_DEPTH) return [];
    const parent = parentOf(id);
    if (parent === undefined) return [];
    chain.unshift(id);
    id = parent;
  }
  return chain;
}

/** `history.state` de una entrada empujada al abrir una vista desde `from` (`null` = portada). */
export function historyEntry(from: string | null): Record<string, string> {
  return { [HISTORY_KEY]: from ?? "" };
}

/** Vista desde la que se empujó la entrada actual (`""` = portada), o `null` si no la empujó la plantilla. */
export function pushedFrom(state: unknown): string | null {
  if (typeof state !== "object" || state === null) return null;
  const from = (state as Record<string, unknown>)[HISTORY_KEY];
  return typeof from === "string" ? from : null;
}

export type CloseAction = { type: "back" } | { type: "replace"; hash: string };

/**
 * Cómo cerrar la vista de arriba de `chain`:
 * - `back`: la entrada actual la empujó la plantilla desde la vista padre; `history.back()`
 *   vuelve a ella y no deja entradas sueltas.
 * - `replace`: enlace profundo o entrada ajena (p. ej. de un montaje anterior en la vista
 *   previa); se sustituye la entrada por la del padre sin salir de la página.
 * `null` si no hay nada abierto.
 */
export function closeAction(chain: readonly string[], historyState: unknown): CloseAction | null {
  if (chain.length === 0) return null;
  const parent = chain.length > 1 ? (chain[chain.length - 2] ?? null) : null;
  return pushedFrom(historyState) === (parent ?? "")
    ? { type: "back" }
    : { type: "replace", hash: viewHash(parent) };
}
