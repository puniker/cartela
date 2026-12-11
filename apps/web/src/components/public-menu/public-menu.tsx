import type { AppLanguage } from "@cartela/shared/languages";
import type { CSSProperties } from "react";
import { InfoIcon } from "lucide-react";

import { Card } from "@/components/ui/card";
import {
  deriveMenuColors,
  menuBodyBackgroundCss,
  menuColorAttributes,
  menuColorStyle,
  type MenuTemplateId,
} from "@/lib/menu-colors";
import { getMenuTexts } from "@/lib/public-menu/menu-i18n";
import { resolveMenuFont, resolveMenuTemplate } from "@/lib/public-menu/template";
import type { AllergenCatalogEntry, PublicMenu as PublicMenuData } from "@/lib/public-menu/types";
import { buildMenuView, type CategoryView } from "@/lib/public-menu/view-model";
import { cn } from "@/lib/utils";

import { CategoryNav } from "./category-nav";
import { DishCard } from "./dish-card";
import { MenuEnhancements } from "./menu-enhancements";
import { MenuFooter } from "./menu-footer";
import { MenuHeader } from "./menu-header";

import "./public-menu.css";

const ROOT_ID = "carta";

/** Título de categoría según la plantilla (la tipografía, `--pm-font-heading`, es común). */
const CATEGORY_TITLE: Record<MenuTemplateId, string> = {
  // Centrado con dos líneas cortas en el acento (por defecto, el color del negocio).
  clasica:
    "flex items-center justify-center gap-3 text-center text-xl before:h-0.5 before:w-6 before:shrink-0 before:rounded-full before:bg-(--pm-accent-text) after:h-0.5 after:w-6 after:shrink-0 after:rounded-full after:bg-(--pm-accent-text)",
  moderna: "text-xl",
  minimal: "text-lg",
};

function CategorySection({
  category,
  template,
  allergensLabel,
  accentPrice,
}: {
  category: CategoryView;
  template: MenuTemplateId;
  allergensLabel: string;
  accentPrice: boolean;
}) {
  const titleId = `${category.anchorId}-h`;
  return (
    <section id={category.anchorId} aria-labelledby={titleId} className={template === "minimal" ? "mt-12" : "mt-10"}>
      <h2
        id={titleId}
        className={cn(
          "mb-4 font-(family-name:--pm-font-heading) font-semibold tracking-tight [overflow-wrap:anywhere]",
          CATEGORY_TITLE[template],
        )}
        lang={category.name.isFallback ? category.name.lang : undefined}
      >
        {category.name.text}
      </h2>
      {template === "minimal" ? (
        // Lista sin cards, separada por líneas (el Separator de shadcn es Radix: aquí basta un borde).
        <ul className="border-t">
          {category.dishes.map((dish) => (
            <li key={dish.id} className="border-b py-5">
              <DishCard dish={dish} allergensLabel={allergensLabel} template={template} accentPrice={accentPrice} />
            </li>
          ))}
        </ul>
      ) : (
        <ul className="flex flex-col gap-3">
          {category.dishes.map((dish) => (
            <li key={dish.id}>
              <Card
                className={cn(
                  "gap-0 p-4",
                  template === "clasica" ? "rounded-lg shadow-none" : "rounded-xl shadow-sm",
                )}
              >
                <DishCard dish={dish} allergensLabel={allergensLabel} template={template} accentPrice={accentPrice} />
              </Card>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/**
 * Carta pública completa (server component). Las tres plantillas comparten este HTML y
 * cambian solo unas clases; el color del negocio va en `style` (calculado aquí, en los dos temas),
 * el fondo personalizado se activa con `data-menu-bg` (y `data-menu-tone` si la página del tema
 * claro es oscura) y la tipografía de los títulos con `data-menu-font` (menu-colors.css).
 */
export function PublicMenu({
  menu,
  lang,
  allergenCatalog,
}: {
  menu: PublicMenuData;
  lang: AppLanguage;
  allergenCatalog: readonly AllergenCatalogEntry[];
}) {
  const { business } = menu;
  const template = resolveMenuTemplate(business.templateId);
  const colors = deriveMenuColors(business.primaryColor, {
    accent: business.accentColor,
    background: business.backgroundColor,
  });
  const style = menuColorStyle(colors) as CSSProperties;
  const bodyBackground = menuBodyBackgroundCss(colors);
  const t = getMenuTexts(lang);
  const view = buildMenuView(menu, lang, allergenCatalog);

  return (
    // El root layout fija <html lang="es">; el idioma real de la carta se marca aquí.
    <div
      id={ROOT_ID}
      className={cn(
        "pm min-h-dvh flex-[1_0_auto] bg-background text-foreground",
        template === "minimal" && "border-t-4 border-t-(--pm-primary)",
      )}
      data-template={template}
      {...menuColorAttributes(colors)}
      data-menu-font={resolveMenuFont(template, business.fontFamily)}
      lang={lang}
      style={style}
    >
      {bodyBackground ? (
        // Fondo propio también al estirar el scroll (el body está fuera de la raíz de la carta).
        // React lo sube al <head>; son colores calculados (#RRGGBB), sin texto del usuario.
        <style href={`menu-bg-${business.id}`} precedence="default">
          {bodyBackground}
        </style>
      ) : null}
      <MenuHeader business={business} lang={lang} texts={t} template={template} />
      <CategoryNav categories={view.categories} label={t.categories} template={template} />
      <main className="mx-auto max-w-2xl px-4 pb-2 sm:px-6">
        {view.hasFallback && lang !== "es" ? (
          <p className="mt-4 flex items-start gap-2 text-sm text-muted-foreground">
            <InfoIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <span>{t.untranslatedNote}</span>
          </p>
        ) : null}
        {view.categories.length === 0 ? (
          <p className="px-4 py-12 text-center text-lg text-muted-foreground">{t.emptyMenu}</p>
        ) : (
          view.categories.map((category) => (
            <CategorySection
              key={category.id}
              category={category}
              template={template}
              allergensLabel={t.allergens}
              accentPrice={colors.hasCustomAccent}
            />
          ))
        )}
      </main>
      <MenuFooter texts={t} location={business.location} template={template} />
      <MenuEnhancements rootId={ROOT_ID} />
    </div>
  );
}
