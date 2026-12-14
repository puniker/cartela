import { isUuid } from "@cartela/shared/common";
import { redirect } from "next/navigation";

import { categoryHref, MENU_PATH } from "@/lib/menu-editor/routes";

/**
 * Las categorías se editan en un diálogo de la Carta (diseño Ir1Qw): la ruta antigua lleva a la
 * Carta con la categoría elegida.
 */
export default async function EditCategoryPage({ params }: PageProps<"/panel/carta/categorias/[id]">): Promise<never> {
  const { id } = await params;
  redirect(isUuid(id) ? categoryHref(id) : MENU_PATH);
}
