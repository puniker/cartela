import { isUuid } from "@cartela/shared/common";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { DishEditor } from "@/components/menu-editor/dish-editor";
import { requireCurrentBusiness } from "@/lib/auth/session";
import { categoryName } from "@/lib/menu-editor/labels";
import { getDishImageUrl } from "@/lib/api/files";

import { editorLanguages, loadMenuEditorData } from "../../data";

export const metadata: Metadata = { title: "Editar plato", robots: { index: false } };

export const instant = false;

export default async function EditDishPage({ params }: PageProps<"/panel/carta/platos/[id]">) {
  const { id } = await params;
  const current = await requireCurrentBusiness(`/panel/carta/platos/${encodeURIComponent(id)}`);
  if (!isUuid(id)) notFound();

  const { categories, allergens } = await loadMenuEditorData(current.business.id);
  const dish = categories.flatMap((c) => c.dishes).find((d) => d.id === id);
  if (!dish) notFound();

  return (
    <DishEditor
      // Si se navega de un plato a otro, el formulario se reinicia.
      key={dish.id}
      businessId={current.business.id}
      languages={editorLanguages(current.business)}
      categories={categories.map((c) => ({ id: c.id, name: c.isVisible ? categoryName(c) : `${categoryName(c)} (oculta)` }))}
      allergens={allergens}
      dish={dish}
      initialCategoryId={dish.categoryId}
      currentImageUrl={getDishImageUrl(dish.imagePath)}
    />
  );
}
