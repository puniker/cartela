/*
 * Formato de precio de la carta (design/plantillas-carta.md §1.5): es-ES en todos los idiomas,
 * sin decimales si el precio es entero ("3 €") y con dos si no ("3,50 €").
 * Difiere a propósito de `formatPrice` de `@/lib/format` (panel: siempre 2 decimales).
 */
const eur0 = new Intl.NumberFormat("es-ES", {
  style: "currency",
  currency: "EUR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const eur2 = new Intl.NumberFormat("es-ES", {
  style: "currency",
  currency: "EUR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Precio formateado o, si es `null`, el texto "según mercado" del idioma que se pasa. */
export function formatMenuPrice(price: number | null, marketPriceText: string): string {
  if (price === null || !Number.isFinite(price)) return marketPriceText;
  return Number.isInteger(price) ? eur0.format(price) : eur2.format(price);
}
