import type { CategoryView } from "@/lib/public-menu/view-model";

/*
 * Decisiones de maquetación de la portada de Escaparate, puras (sin React) para poder probarlas.
 */

/** Foto de portada de una categoría: la del primer plato que tenga foto, o `null`. */
export function categoryCover(category: Pick<CategoryView, "dishes">): string | null {
  for (const dish of category.dishes) {
    if (dish.imageUrl) return dish.imageUrl;
  }
  return null;
}

/** Bloque de color de una tarjeta sin foto: color del negocio o su tinte suave. */
export type CardTone = "primary" | "soft";

export type CardLayout = {
  /** En móvil (2 columnas) ocupa la fila entera, más apaisada. Desde `md`, todas iguales. */
  wide: boolean;
  tone: CardTone;
};

/**
 * Rejilla de la portada en móvil (2 columnas): la primera tarjeta destaca a todo el ancho y,
 * si quedan impares, la última también, para que no quede un hueco. Las demás van de dos en
 * dos con los tonos en damero (sin foto se alternan color y tinte), así una carta sin fotos
 * no es un bloque plano.
 */
export function cardLayout(index: number, total: number): CardLayout {
  if (index === 0) return { wide: true, tone: "primary" };
  const lastWide = total % 2 === 0 && index === total - 1;
  if (lastWide) return { wide: true, tone: "soft" };
  const middle = index - 1;
  const row = Math.floor(middle / 2);
  const column = middle % 2;
  return { wide: false, tone: (row + column) % 2 === 0 ? "soft" : "primary" };
}

/** Las primeras tarjetas (por encima del pliegue en un móvil) cargan su foto sin esperar. */
export const EAGER_CARDS = 3;

/** Primera letra (grafema simple) de un texto, para la inicial decorativa de los bloques sin foto. */
export function initialOf(text: string): string {
  const first = Array.from(text.trim())[0];
  return first ? first.toLocaleUpperCase() : "";
}
