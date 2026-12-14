import { APP_LANGUAGES, BASE_LANGUAGE, isAppLanguage } from "@cartela/shared/languages";
import { can } from "@cartela/shared/roles";
import type { Metadata } from "next";

import { MenuTabs } from "@/components/common/menu-tabs";
import { LanguagesPanel, type LanguageProgressRow } from "@/components/menu-editor/languages-panel";
import { requireCurrentBusiness } from "@/lib/auth/session";
import { categoryName, dishName } from "@/lib/menu-editor/labels";
import { enabledLanguages } from "@/lib/menu-editor/languages";
import { languageProgress, pendingTranslationCount } from "@/lib/menu-editor/progress";
import { MENU_LANGUAGES_PATH, MENU_PATH } from "@/lib/menu-editor/routes";
import { firstParam } from "@/lib/navigation";

import { PageHeader } from "../../_components/page-header";
import { loadMenuEditorData } from "../data";

export const metadata: Metadata = { title: "Idiomas de la carta", robots: { index: false } };

export const instant = false;

/**
 * Carta · Idiomas (spec rediseno-v4 D10; diseños WdToP y Z4K8BZ): pestaña «Idiomas» de la
 * Carta. Todos los miembros ven el progreso y los platos pendientes (el personal traduce);
 * activar idiomas y elegir el de por defecto exige `business:update` (también en la API).
 */
export default async function MenuLanguagesPage({ searchParams }: PageProps<"/panel/carta/idiomas">) {
  const current = await requireCurrentBusiness(MENU_LANGUAGES_PATH);
  const { business } = current;
  const [{ categories }, params] = await Promise.all([loadMenuEditorData(business.id), searchParams]);
  const dishes = categories.flatMap((c) => c.dishes);
  const categoryOf = new Map(categories.flatMap((c) => c.dishes.map((d) => [d.id, categoryName(c)] as const)));
  const languages = enabledLanguages(business.enabled_languages);

  const progress: LanguageProgressRow[] = APP_LANGUAGES.map((lang) => {
    const p = languageProgress(dishes, lang);
    return {
      lang,
      translated: p.translated,
      total: p.total,
      pending: p.pending.map((d) => ({ id: d.id, name: dishName(d), category: categoryOf.get(d.id) ?? "" })),
    };
  });
  const requested = firstParam(params.idioma);
  const defaultLanguage = languages.includes(business.default_language) ? business.default_language : BASE_LANGUAGE;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Carta"
        description={
          <span className="max-md:hidden">
            Elige en qué idiomas se puede leer tu carta. Desactivar uno no borra lo que ya has traducido.
          </span>
        }
      />
      <MenuTabs
        active="languages"
        dishesHref={MENU_PATH}
        languagesHref={MENU_LANGUAGES_PATH}
        dishCount={dishes.length}
        untranslatedCount={pendingTranslationCount(dishes, languages)}
      />
      <LanguagesPanel
        // Al cambiar de local se reinicia el estado.
        key={business.id}
        businessId={business.id}
        initial={{ enabled: languages, defaultLanguage }}
        progress={progress}
        canEdit={can(current.role, "business:update")}
        requestedLanguage={isAppLanguage(requested) ? requested : null}
      />
    </div>
  );
}
