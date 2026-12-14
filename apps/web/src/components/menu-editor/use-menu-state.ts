"use client";

import { useOptimistic, useTransition } from "react";
import { toast } from "sonner";

import { setDishAvailabilityAction } from "@/app/panel/carta/actions";
import { dishName } from "@/lib/menu-editor/labels";
import { SAVE_FAILED } from "@/lib/menu-editor/messages";
import { applyOrder } from "@/lib/menu-editor/reorder";
import type { EditorCategory, EditorDish } from "@/lib/menu-editor/types";

/*
 * Estado optimista de la carta en el panel (Inicio y Carta · Platos). Cada cambio se pinta al
 * momento, se guarda con su server action (que revalida la carta pública) y, si falla, se
 * revierte solo (useOptimistic) y se avisa con un toast de error que no se cierra solo.
 */

export type MenuAction =
  | { type: "availability"; dishId: string; value: boolean; at: string }
  | { type: "categoryVisibility"; categoryId: string; value: boolean }
  | { type: "reorderCategories"; ids: string[] }
  | { type: "reorderDishes"; categoryId: string; ids: string[] };

export function menuReducer(state: EditorCategory[], action: MenuAction): EditorCategory[] {
  switch (action.type) {
    case "availability":
      return state.map((c) => ({
        ...c,
        dishes: c.dishes.map((d) =>
          d.id === action.dishId ? { ...d, isAvailable: action.value, soldOutAt: action.value ? null : action.at } : d,
        ),
      }));
    case "categoryVisibility":
      return state.map((c) => (c.id === action.categoryId ? { ...c, isVisible: action.value } : c));
    case "reorderCategories":
      return applyOrder(state, action.ids);
    case "reorderDishes":
      return state.map((c) => (c.id === action.categoryId ? { ...c, dishes: applyOrder(c.dishes, action.ids) } : c));
  }
}

/** Los avisos con «Deshacer» duran algo más que los normales. */
export const UNDO_DURATION = 6000;

/** Los errores no se cierran solos (hay que leerlos). */
export function showError(message: string) {
  toast.error(message, { duration: Infinity, closeButton: true });
}

/** Lo único que se mira del resultado de una server action (`ActionResult` de cualquier tipo). */
type MutationResult = { ok: true } | { ok: false; error: string };

export function useMenuState(businessId: string, categories: EditorCategory[]) {
  const [, startTransition] = useTransition();
  const [menu, applyOptimistic] = useOptimistic(categories, menuReducer);

  /** Aplica un cambio optimista y lo persiste; si falla, se revierte solo y se avisa. */
  function run(action: MenuAction, call: () => Promise<MutationResult>) {
    startTransition(async () => {
      applyOptimistic(action);
      let result: MutationResult;
      try {
        result = await call();
      } catch {
        result = { ok: false, error: SAVE_FAILED };
      }
      if (!result.ok) showError(result.error || SAVE_FAILED);
    });
  }

  /** «Se ha acabado» / «Ya hay»: toast con «Deshacer» (diseño «Móvil · Buscar y marcar agotado»). */
  function setAvailability(dish: Pick<EditorDish, "id" | "translations">, value: boolean) {
    const name = dishName(dish);
    toast.success(value ? `${name}: disponible. Vuelve a salir en la carta.` : `${name}: agotado. Ya no sale en la carta.`, {
      duration: UNDO_DURATION,
      action: { label: "Deshacer", onClick: () => setAvailability(dish, !value) },
    });
    run({ type: "availability", dishId: dish.id, value, at: new Date().toISOString() }, () =>
      setDishAvailabilityAction(businessId, dish.id, value),
    );
  }

  return { menu, run, setAvailability };
}
