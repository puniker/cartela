import type { Metadata } from "next";

import { CategoryEditor } from "@/components/menu-editor/category-editor";
import { requireCurrentBusiness } from "@/lib/auth/session";

import { editorLanguages } from "../../data";

export const metadata: Metadata = { title: "Nueva categoría", robots: { index: false } };

export const instant = false;

export default async function NewCategoryPage() {
  const current = await requireCurrentBusiness("/panel/carta/categorias/nueva");
  return (
    <CategoryEditor businessId={current.business.id} languages={editorLanguages(current.business)} category={null} />
  );
}
