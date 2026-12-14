import type { DishView } from "@/lib/public-menu/view-model";
import { cn } from "@/lib/utils";

/**
 * Precio de un plato, ya formateado (`8,50 €`) o «Según mercado» (`isMarketPrice`), con cifras
 * tabulares. El precio normal no parte línea; «Según mercado» sí puede partir y se alinea al final.
 * El color y el tamaño los pone la plantilla con `className`.
 */
export function DishPrice({
  dish,
  as: Tag = "p",
  className,
}: {
  dish: Pick<DishView, "price" | "isMarketPrice">;
  as?: "p" | "span";
  className?: string;
}) {
  return (
    <Tag
      className={cn(
        "font-medium tabular-nums",
        dish.isMarketPrice ? "shrink text-end" : "shrink-0 whitespace-nowrap",
        className,
      )}
    >
      {dish.price}
    </Tag>
  );
}
