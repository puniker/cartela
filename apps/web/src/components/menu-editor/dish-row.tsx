"use client";

import type { AppLanguage } from "@cartela/shared/languages";
import { CircleSlashIcon } from "lucide-react";
import Link from "next/link";
import type { CSSProperties } from "react";

import { AllergenIcon } from "@/components/allergens/allergen-icon";
import { Badge } from "@/components/ui/badge";
import { formatPrice } from "@/lib/format";
import { getTranslation } from "@/lib/i18n/translations";
import { dishName } from "@/lib/menu-editor/labels";
import { dishTranslationLabel } from "@/lib/menu-editor/progress";
import type { MoveDirection } from "@/lib/menu-editor/reorder";
import { dishHref } from "@/lib/menu-editor/routes";
import type { EditorDish } from "@/lib/menu-editor/types";
import { cn } from "@/lib/utils";

import { AvailabilityToggle } from "./availability-toggle";
import { DishThumb } from "./dish-thumb";
import { DragHandle, ReorderButtons } from "./reorder-controls";
import type { DragHandleProps } from "./use-drag-reorder";

export const MARKET_PRICE_LABEL = "Según mercado";

/**
 * Fila de plato de Carta · Platos (diseños doPdN, ZvM6w y Z5uGki). Escritorio: asa, foto de
 * 60 px, nombre (+ «Agotado»), descripción, alérgenos (icono con texto accesible) y estado de
 * traducción, precio y disponibilidad. Móvil y tablet: foto, nombre, precio y el interruptor.
 * El nombre enlaza al editor y el enlace cubre toda la fila; asa e interruptor van por encima.
 * En modo ordenar, Subir/Bajar sustituyen al interruptor.
 */
export function DishRow({
  dish,
  languages,
  allergenLabels,
  categoryLabel,
  onAvailability,
  drag,
  reorder,
}: {
  dish: EditorDish;
  languages: readonly AppLanguage[];
  allergenLabels: ReadonlyMap<string, string>;
  /** Nombre de la categoría (en resultados de búsqueda y filtros). */
  categoryLabel?: string;
  onAvailability: (dish: EditorDish, value: boolean) => void;
  /** Arrastre (solo con la carta sin filtrar). `always`: también en móvil (modo ordenar). */
  drag?: { handle: DragHandleProps; style?: CSSProperties; className?: string; always?: boolean };
  reorder?: {
    index: number;
    total: number;
    onMove: (direction: MoveDirection) => void;
    registerButton: (direction: MoveDirection, el: HTMLButtonElement | null) => void;
  };
}) {
  const name = dishName(dish);
  const price = formatPrice(dish.price) ?? MARKET_PRICE_LABEL;
  const description = getTranslation(dish.translations, "es", "description");
  const translation = dishTranslationLabel(dish, languages);
  const soldOut = !dish.isAvailable;

  return (
    <li
      id={`plato-${dish.id}`}
      data-sortable-item={drag ? "" : undefined}
      style={drag?.style}
      className={cn(
        "relative flex min-w-0 scroll-mt-28 items-center gap-3 rounded-[14px] border bg-card p-3 xl:gap-3.5 xl:py-3 xl:pr-4 xl:pl-2",
        drag?.className,
      )}
    >
      {drag ? <DragHandle {...drag.handle} className={drag.always ? undefined : "max-xl:hidden"} /> : null}
      <DishThumb
        imagePath={dish.imagePath}
        size={60}
        dimmed={soldOut}
        className={cn("size-14 rounded-xl xl:size-15", reorder && "max-md:hidden")}
      />

      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex min-w-0 items-center gap-2">
          <Link
            href={dishHref(dish.id)}
            className={cn(
              "min-w-0 truncate text-base font-bold outline-none",
              "after:absolute after:inset-0 after:rounded-[inherit] focus-visible:after:ring-[3px] focus-visible:after:ring-ring",
              soldOut ? "text-muted-foreground" : "text-foreground",
            )}
          >
            <span className="sr-only">Editar </span>
            {name}
          </Link>
          {soldOut ? (
            <Badge variant="sold-out" className="max-xl:hidden">
              <CircleSlashIcon aria-hidden="true" />
              Agotado
            </Badge>
          ) : null}
        </div>

        {description ? <p className="truncate text-sm text-muted-foreground max-xl:hidden">{description}</p> : null}

        {/* Móvil y tablet: precio y «Agotado» bajo el nombre. */}
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 xl:hidden">
          <span className={cn("text-sm font-bold tabular-nums", soldOut ? "text-muted-foreground" : "text-foreground")}>
            {price}
          </span>
          {soldOut ? (
            <Badge variant="sold-out">
              <CircleSlashIcon aria-hidden="true" />
              Agotado
            </Badge>
          ) : null}
        </div>

        <div className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 text-[13px] text-muted-foreground max-xl:hidden">
          {dish.allergens.length > 0 ? (
            <ul aria-label="Alérgenos" className="flex items-center gap-1.5">
              {dish.allergens.map((code) => (
                <li key={code} className="flex">
                  <AllergenIcon code={code} className="size-4 shrink-0" />
                  <span className="sr-only">{allergenLabels.get(code) ?? code}</span>
                </li>
              ))}
            </ul>
          ) : null}
          {translation ? (
            <span>
              {dish.allergens.length > 0 ? <span aria-hidden="true">· </span> : null}
              {translation}
            </span>
          ) : null}
        </div>

        {categoryLabel ? <span className="text-[13px] text-muted-foreground">{categoryLabel}</span> : null}
      </div>

      <span
        className={cn(
          "shrink-0 text-right text-[17px] font-bold tabular-nums max-xl:hidden",
          soldOut ? "text-muted-foreground" : "text-foreground",
        )}
      >
        {price}
      </span>

      {reorder ? (
        <ReorderButtons
          name={name}
          index={reorder.index}
          total={reorder.total}
          onMove={reorder.onMove}
          registerButton={reorder.registerButton}
        />
      ) : (
        <AvailabilityToggle checked={dish.isAvailable} dishName={name} onChange={(value) => onAvailability(dish, value)} />
      )}
    </li>
  );
}
