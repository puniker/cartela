"use client";

import { createContext, use, type ReactNode } from "react";

/*
 * Puente entre el layout de la carta y su `not-found.tsx` para la carta oculta (plan §6.5).
 *
 * La carta oculta responde 404 (no es indexable y no debe parecer una carta viva), así que la
 * página llama a `notFound()`. Pero `not-found.tsx` no recibe `params` ni props y la pantalla
 * «Carta no disponible» necesita el nombre, el logo y el color del local. El layout del segmento
 * (que sí tiene `params` y envuelve al `not-found` del mismo segmento) pinta esa pantalla en el
 * servidor y la deja aquí; `not-found.tsx` la muestra si existe y, si no, «Esta carta no existe».
 *
 * Solo viaja un nodo ya renderizado en el servidor: el JS de cliente es este contexto.
 */
const UnpublishedMenuContext = createContext<ReactNode>(null);

export function UnpublishedMenuProvider({ page, children }: { page: ReactNode; children: ReactNode }) {
  return <UnpublishedMenuContext value={page}>{children}</UnpublishedMenuContext>;
}

/** La pantalla de la carta oculta si el layout la ha dejado; si no, `fallback` (carta que no existe). */
export function UnpublishedMenuOr({ fallback }: { fallback: ReactNode }) {
  const page = use(UnpublishedMenuContext);
  return page ?? fallback;
}
