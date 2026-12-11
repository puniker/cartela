import type { Metadata } from "next";

import { MenuEditor } from "@/components/menu-editor/menu-editor";
import { requireCurrentBusiness } from "@/lib/auth/session";
import { MENU_NOTICES } from "@/lib/menu-editor/messages";
import { firstParam } from "@/lib/navigation";
import { getMenuPublicUrl } from "@/lib/qr";

import { editorLanguages, loadMenuEditorData } from "./data";

export const metadata: Metadata = { title: "Carta", robots: { index: false } };

// Lee la sesión (cookies): siempre por petición.
export const instant = false;

export default async function MenuEditorPage({ searchParams }: PageProps<"/panel/carta">) {
  const current = await requireCurrentBusiness("/panel/carta");
  const [{ categories, allergens }, params] = await Promise.all([loadMenuEditorData(current.business.id), searchParams]);
  const notice = MENU_NOTICES[firstParam(params.aviso) ?? ""] ?? null;

  return (
    <MenuEditor
      businessId={current.business.id}
      publicUrl={getMenuPublicUrl(current.business.slug)}
      languages={editorLanguages(current.business)}
      categories={categories}
      allergens={allergens}
      notice={notice}
    />
  );
}
