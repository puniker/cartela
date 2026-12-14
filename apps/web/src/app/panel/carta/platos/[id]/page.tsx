import { isUuid } from "@cartela/shared/common";
import { isAppLanguage } from "@cartela/shared/languages";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { DishEditor } from "@/components/menu-editor/dish-editor";
import { getDishImageUrl } from "@/lib/api/files";
import { requireCurrentBusiness } from "@/lib/auth/session";
import { categoryName } from "@/lib/menu-editor/labels";
import { enabledLanguages } from "@/lib/menu-editor/languages";
import { MENU_LANGUAGES_PATH } from "@/lib/menu-editor/routes";
import { firstParam } from "@/lib/navigation";
import { getMenuPublicUrl } from "@/lib/qr";

import { loadMenuEditorData } from "../../data";

export const metadata: Metadata = { title: "Editar plato", robots: { index: false } };

export const instant = false;

export default async function EditDishPage({ params, searchParams }: PageProps<"/panel/carta/platos/[id]">) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const current = await requireCurrentBusiness(`/panel/carta/platos/${encodeURIComponent(id)}`);
  if (!isUuid(id)) notFound();

  const { business } = current;
  const { categories, allergens } = await loadMenuEditorData(business.id);
  const dish = categories.flatMap((c) => c.dishes).find((d) => d.id === id);
  if (!dish) notFound();

  // «Traducir» desde Carta · Idiomas abre la pestaña de ese idioma y vuelve allí al guardar.
  const requested = firstParam(query.idioma);
  const initialLanguage = isAppLanguage(requested) ? requested : null;

  return (
    <DishEditor
      // Si se navega de un plato a otro (p. ej. al duplicar), el formulario se reinicia.
      key={dish.id}
      businessId={business.id}
      publicUrl={getMenuPublicUrl(business.slug)}
      languages={enabledLanguages(business.enabled_languages)}
      categories={categories.map((c) => ({ id: c.id, name: c.isVisible ? categoryName(c) : `${categoryName(c)} (oculta)` }))}
      allergens={allergens}
      dish={dish}
      initialCategoryId={dish.categoryId}
      initialLanguage={initialLanguage}
      backHref={initialLanguage ? `${MENU_LANGUAGES_PATH}?idioma=${initialLanguage}` : undefined}
      currentImageUrl={getDishImageUrl(dish.imagePath)}
    />
  );
}
