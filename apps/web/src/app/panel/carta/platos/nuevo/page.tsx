import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { DishEditor } from "@/components/menu-editor/dish-editor";
import { requireCurrentBusiness } from "@/lib/auth/session";
import { categoryName } from "@/lib/menu-editor/labels";
import { firstParam } from "@/lib/navigation";

import { editorLanguages, loadMenuEditorData } from "../../data";

export const metadata: Metadata = { title: "Nuevo plato", robots: { index: false } };

export const instant = false;

export default async function NewDishPage({ searchParams }: PageProps<"/panel/carta/platos/nuevo">) {
  const current = await requireCurrentBusiness("/panel/carta/platos/nuevo");
  const [{ categories, allergens }, params] = await Promise.all([
    loadMenuEditorData(current.business.id),
    searchParams,
  ]);
  // Sin categorías no se puede crear un plato: primero la categoría.
  if (categories.length === 0) redirect("/panel/carta/categorias/nueva");

  const requested = firstParam(params.categoria);
  const initialCategoryId = categories.find((c) => c.id === requested)?.id ?? categories[0]!.id;

  return (
    <DishEditor
      businessId={current.business.id}
      languages={editorLanguages(current.business)}
      categories={categories.map((c) => ({ id: c.id, name: c.isVisible ? categoryName(c) : `${categoryName(c)} (oculta)` }))}
      allergens={allergens}
      dish={null}
      initialCategoryId={initialCategoryId}
      currentImageUrl={null}
    />
  );
}
