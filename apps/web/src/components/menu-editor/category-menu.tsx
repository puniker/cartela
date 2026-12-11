"use client";

import { EyeIcon, EyeOffIcon, MoreHorizontalIcon, PencilIcon, Trash2Icon } from "lucide-react";
import Link from "next/link";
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
import type { EditorCategory } from "@/lib/menu-editor/types";

/**
 * Menú de acciones de la cabecera de categoría (§8.4): editar nombre y traducciones,
 * ocultar o mostrar en la carta y borrar (con confirmación).
 *
 * El borrado se confirma con `ConfirmDialog` en modo controlado y sin disparador, porque se abre
 * desde un elemento del menú (que se cierra al elegirlo): foco inicial en "Cancelar", no se
 * puede cerrar mientras borra y el foco vuelve al botón del menú (`returnFocusRef`).
 */
export function CategoryMenu({
  category,
  onVisibility,
  onDelete,
}: {
  category: EditorCategory;
  onVisibility: (value: boolean) => void;
  onDelete: () => Promise<void>;
}) {
  const [confirming, setConfirming] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const name = categoryName(category);

  return (
    <>
      {/* No modal: así el AlertDialog que se abre desde el menú no compite con su foco. */}
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button ref={triggerRef} variant="ghost" size="icon" aria-label={`Acciones de ${name}`}>
            <MoreHorizontalIcon aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64">
          <DropdownMenuItem asChild>
            <Link href={`/panel/carta/categorias/${category.id}`}>
              <PencilIcon aria-hidden="true" />
              Editar nombre y traducciones
            </Link>
          </DropdownMenuItem>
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
