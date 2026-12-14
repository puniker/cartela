import { redirect } from "next/navigation";

import { MENU_PATH } from "@/lib/menu-editor/routes";

/** Las categorías se crean en un diálogo de la Carta (diseño Ir1Qw): ruta antigua → Carta. */
export default function NewCategoryPage(): never {
  redirect(MENU_PATH);
}
