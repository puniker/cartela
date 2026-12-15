import type { AppLanguage } from "@cartela/shared/languages";

import { getLogoUrl } from "@/lib/api/files";
import { deriveMenuColors } from "@/lib/menu-colors";
import { getMenuTexts } from "@/lib/public-menu/menu-i18n";
import { getMenuTemplateGround, resolveMenuDesign, resolveMenuTemplate } from "@/lib/public-menu/template";
import type { AllergenCatalogEntry, PublicMenu as PublicMenuData } from "@/lib/public-menu/types";
import { buildMenuView } from "@/lib/public-menu/view-model";

import { MENU_TEMPLATE_COMPONENTS } from "./templates/registry";

/**
 * Carta pública completa (specs/plantillas-carta-v2/spec.md §3.2): prepara los datos y despacha
 * a la plantilla del negocio (`MENU_TEMPLATE_COMPONENTS`, carga diferida). Universal (D7): sin hooks, async ni imports de
 * servidor; se pinta en el servidor en `/c/...` y en el cliente dentro de la vista previa.
 *
 * `logoUrl`: `undefined` = la URL pública de `business.logoPath`; la vista previa pasa aquí el
 * `blob:` del logo sin guardar (o `null` para quitarlo).
 */
export function PublicMenu({
  menu,
  lang,
  allergenCatalog,
  logoUrl,
}: {
  menu: PublicMenuData;
  lang: AppLanguage;
  allergenCatalog: readonly AllergenCatalogEntry[];
  logoUrl?: string | null;
}) {
  const { business } = menu;
  const template = resolveMenuTemplate(business.templateId);
  // Solo cuenta lo que la plantilla declara editable; el resto se queda en la BD sin aplicarse.
  const design = resolveMenuDesign(template, {
    primary: business.primaryColor,
    accent: business.accentColor,
    background: business.backgroundColor,
    font: business.fontFamily,
  });
  const colors = deriveMenuColors(design.primary, {
    ground: getMenuTemplateGround(template),
    accent: design.accent,
    background: design.background,
  });
  const Template = MENU_TEMPLATE_COMPONENTS[template];

  return (
    <Template
      business={business}
      lang={lang}
      view={buildMenuView(menu, lang, allergenCatalog)}
      texts={getMenuTexts(lang)}
      colors={colors}
      font={design.font}
      logoUrl={logoUrl === undefined ? getLogoUrl(business.logoPath) : logoUrl}
    />
  );
}
