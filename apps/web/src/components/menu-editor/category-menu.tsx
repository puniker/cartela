"use client";

import {
  ArrowDownIcon,
  ArrowUpDownIcon,
  ArrowUpIcon,
  EllipsisVerticalIcon,
  EyeIcon,
  EyeOffIcon,
  Trash2Icon,
} from "lucide-react";
import { useRef, useState } from "react";

import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { categoryName, deleteCategoryDescription } from "@/lib/menu-editor/labels";
import type { MoveDirection } from "@/lib/menu-editor/reorder";
import type { EditorCategory } from "@/lib/menu-editor/types";

/**
 * «Más opciones» de la categoría (⋮): subir o bajar la categoría (la vía por teclado del
 * arrastre), ordenar sus platos, ocultarla o mostrarla en la carta y borrarla con confirmación.
 *
 * El borrado se confirma con `ConfirmDialog` controlado y sin disparador (se abre desde un
 * elemento del menú, que se cierra al elegirlo); el foco vuelve al botón del menú.
 */
export function CategoryMenu({
  category,
  index,
  total,
  onMove,
  onSortDishes,
  onVisibility,
  onDelete,
}: {
  category: EditorCategory;
  index: number;
  total: number;
  onMove: (direction: MoveDirection) => void;
  onSortDishes?: () => void;
  onVisibility: (value: boolean) => void;
  onDelete: () => Promise<void>;
}) {
  const [confirming, setConfirming] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const name = categoryName(category);

  return (
    <>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button ref={triggerRef} variant="neutral" size="icon" aria-label={`Más opciones de ${name}`}>
            <EllipsisVerticalIcon aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64">
          <DropdownMenuItem disabled={index === 0} onSelect={() => onMove("up")}>
            <ArrowUpIcon aria-hidden="true" />
            Subir categoría
          </DropdownMenuItem>
          <DropdownMenuItem disabled={index === total - 1} onSelect={() => onMove("down")}>
            <ArrowDownIcon aria-hidden="true" />
            Bajar categoría
          </DropdownMenuItem>
          {onSortDishes ? (
            <DropdownMenuItem onSelect={onSortDishes}>
              <ArrowUpDownIcon aria-hidden="true" />
              Ordenar platos
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuItem onSelect={() => onVisibility(!category.isVisible)}>
            {category.isVisible ? <EyeOffIcon aria-hidden="true" /> : <EyeIcon aria-hidden="true" />}
            {category.isVisible ? "Ocultar en la carta" : "Mostrar en la carta"}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onSelect={() => setConfirming(true)}>
            <Trash2Icon aria-hidden="true" />
            Borrar categoría…
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        returnFocusRef={triggerRef}
        title={`¿Borrar «${name}»?`}
        description={deleteCategoryDescription(category.dishes.length)}
        confirmLabel="Borrar categoría"
        onConfirm={onDelete}
      />
    </>
  );
}
