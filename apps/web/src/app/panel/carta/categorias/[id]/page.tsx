import { isUuid } from "@cartela/shared/common";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { CategoryEditor } from "@/components/menu-editor/category-editor";
import { requireCurrentBusiness } from "@/lib/auth/session";

import { editorLanguages, loadMenuEditorData } from "../../data";

export const metadata: Metadata = { title: "Editar categoría", robots: { index: false } };

export const instant = false;

export default async function EditCategoryPage({ params }: PageProps<"/panel/carta/categorias/[id]">) {
  const { id } = await params;
  const current = await requireCurrentBusiness(`/panel/carta/categorias/${encodeURIComponent(id)}`);
  if (!isUuid(id)) notFound();

  const { categories } = await loadMenuEditorData(current.business.id);
  const category = categories.find((c) => c.id === id);
  if (!category) notFound();

  return (
    <CategoryEditor
      key={category.id}
      businessId={current.business.id}
      languages={editorLanguages(current.business)}
      category={category}
    />
  );
}
