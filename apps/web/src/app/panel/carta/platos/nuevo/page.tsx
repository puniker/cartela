import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { DishEditor } from "@/components/menu-editor/dish-editor";
import { requireCurrentBusiness } from "@/lib/auth/session";
import { categoryName } from "@/lib/menu-editor/labels";
import { enabledLanguages } from "@/lib/menu-editor/languages";
import { MENU_PATH } from "@/lib/menu-editor/routes";
import { firstParam } from "@/lib/navigation";
import { getMenuPublicUrl } from "@/lib/qr";

import { loadMenuEditorData } from "../../data";

export const metadata: Metadata = { title: "Nuevo plato", robots: { index: false } };

export const instant = false;

export default async function NewDishPage({ searchParams }: PageProps<"/panel/carta/platos/nuevo">) {
  const current = await requireCurrentBusiness("/panel/carta/platos/nuevo");
  const { business } = current;
  const [{ categories, allergens }, params] = await Promise.all([loadMenuEditorData(business.id), searchParams]);
  // Sin categorías no se puede crear un plato: la Carta vacía invita a crear la primera.
  if (categories.length === 0) redirect(MENU_PATH);

  const requested = firstParam(params.categoria);
  const initialCategoryId = categories.find((c) => c.id === requested)?.id ?? categories[0]!.id;

  return (
    <DishEditor
      businessId={business.id}
      publicUrl={getMenuPublicUrl(business.slug)}
      languages={enabledLanguages(business.enabled_languages)}
      categories={categories.map((c) => ({ id: c.id, name: c.isVisible ? categoryName(c) : `${categoryName(c)} (oculta)` }))}
      allergens={allergens}
      dish={null}
      initialCategoryId={initialCategoryId}
      currentImageUrl={null}
    />
  );
}
