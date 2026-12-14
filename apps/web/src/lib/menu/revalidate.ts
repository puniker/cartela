import "server-only";

import { revalidateTag, updateTag } from "next/cache";
import { after } from "next/server";

import { menuSlugTag, menuTag } from "./cache-tags";

/**
 * Margen para la segunda invalidación (ver `revalidateMenu`). Cubre un render de la carta que
 * leyó los datos antes de la mutación y termina después: su lectura a la API se corta a los
 * 10 s (`DEFAULT_TIMEOUT_MS` de `lib/api/server.ts`) y el render en sí tarda milisegundos.
 */
const SETTLE_MS = 15_000;

/**
 * Invalida la carta pública cacheada de un negocio. Llamar en TODA server action que
 * mute la carta (categorías, platos, alérgenos, fotos) o el negocio (nombre, logo,
 * plantilla, color, idiomas, slug).
 *
 * 1. `updateTag`: expiración inmediata, el siguiente visitante ya ve el cambio.
 * 2. Pasados `SETTLE_MS`, `revalidateTag(..., { expire: 0 })` desde `after()`, ya con la
 *    respuesta enviada. Hace falta porque la carta es una entrada ISR por URL y Next la fecha
 *    al GUARDARLA, no al empezar el render: si una visita (o un prefetch) leyó la carta antes
 *    de la mutación y su render se guarda después del `updateTag`, esa entrada pasa por fresca
 *    y se serviría sin el cambio hasta el `revalidate` del perfil (1 h). Pasaba al crear un
 *    plato con foto y abrir la carta mientras se subía. La segunda invalidación descarta
 *    cualquier render que se solapara con la mutación; si no hubo solape, solo cuesta volver
 *    a pedir la carta una vez.
 *
 * SOLO funciona dentro de Server Actions; en un Route Handler usa
 * `revalidateTag(menuTag(id), { expire: 0 })`.
 *
 * @param slugs slugs afectados además del negocio (al crear el negocio o al cambiar el
 *              slug: pasa el antiguo y el nuevo) para limpiar respuestas `redirect`/`not_found`.
 */
export function revalidateMenu(businessId: string, options: { slugs?: readonly string[] } = {}): void {
  const tags = [menuTag(businessId), ...(options.slugs ?? []).filter(Boolean).map(menuSlugTag)];
  for (const tag of tags) updateTag(tag);

  after(async () => {
    await new Promise((resolve) => setTimeout(resolve, SETTLE_MS));
    for (const tag of tags) revalidateTag(tag, { expire: 0 });
  });
}

/**
 * Invalida la carta pública de varios negocios desde un Route Handler (webhook de la API,
 * `POST /api/revalidate`: reinicio diario de agotados), donde no existe `updateTag`. Misma
 * estrategia que `revalidateMenu`: `revalidateTag(..., { expire: 0 })` al momento (la siguiente
 * visita ya no recibe la carta vieja) y otra vez pasados `SETTLE_MS` desde `after()`, para
 * descartar un render que leyera la carta antes del cambio y se guardara después.
 */
export function revalidateMenusFromRouteHandler(businessIds: readonly string[]): void {
  const tags = [...new Set(businessIds)].map(menuTag);
  for (const tag of tags) revalidateTag(tag, { expire: 0 });

  after(async () => {
    await new Promise((resolve) => setTimeout(resolve, SETTLE_MS));
    for (const tag of tags) revalidateTag(tag, { expire: 0 });
  });
}
