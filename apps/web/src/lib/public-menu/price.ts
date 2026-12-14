import { formatPrice } from "@/lib/format";

/*
 * Formato de precio de la carta (design/plantillas-carta.md §1.4.1): el mismo que el panel
 * (`formatPrice` de `@/lib/format`), es-ES en todos los idiomas y siempre con dos decimales
 * ("9,00 €", "3,50 €"), como el diseño v4.
 */

/** Precio formateado o, si es `null`, el texto "según mercado" del idioma que se pasa. */
export function formatMenuPrice(price: number | null, marketPriceText: string): string {
  return formatPrice(price) ?? marketPriceText;
}
