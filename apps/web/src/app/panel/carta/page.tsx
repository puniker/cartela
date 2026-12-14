import { can } from "@cartela/shared/roles";
import type { Metadata } from "next";

import { MenuEditor } from "@/components/menu-editor/menu-editor";
import { requireCurrentBusiness } from "@/lib/auth/session";
import { enabledLanguages } from "@/lib/menu-editor/languages";
import { MENU_NOTICES } from "@/lib/menu-editor/messages";
import { pendingTranslationCount } from "@/lib/menu-editor/progress";
import { firstParam } from "@/lib/navigation";

import { loadMenuEditorData } from "./data";

export const metadata: Metadata = { title: "Carta", robots: { index: false } };

// Lee la sesión (cookies): siempre por petición.
export const instant = false;

/** Carta · Platos (spec rediseno-v4: diseños doPdN, tlCmR, ZvM6w, h07UDy y Z5uGki). */
export default async function MenuEditorPage({ searchParams }: PageProps<"/panel/carta">) {
  const current = await requireCurrentBusiness("/panel/carta");
  const { business } = current;
  const [{ categories, allergens }, params] = await Promise.all([loadMenuEditorData(business.id), searchParams]);
  const notice = MENU_NOTICES[firstParam(params.aviso) ?? ""] ?? null;
  const languages = enabledLanguages(business.enabled_languages);
  const dishes = categories.flatMap((c) => c.dishes);

  return (
    <MenuEditor
      // Al cambiar de local se reinicia el estado (categoría elegida, búsqueda…).
      key={business.id}
      businessId={business.id}
      languages={languages}
      categories={categories}
      allergens={allergens}
      untranslatedCount={pendingTranslationCount(dishes, languages)}
      notice={notice}
      initialCategoryId={firstParam(params.categoria) ?? null}
      canImport={can(current.role, "menu:import")}
    />
  );
}
