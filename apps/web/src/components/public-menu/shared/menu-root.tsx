import type { MenuFont } from "@cartela/shared/business";
import type { AppLanguage } from "@cartela/shared/languages";
import type { CSSProperties, ReactNode } from "react";

import {
  menuBodyCss,
  menuBodyKey,
  menuColorAttributes,
  menuColorStyle,
  type MenuColors,
} from "@/lib/menu-colors";
import { cn } from "@/lib/utils";

import { MenuEnhancements } from "./menu-enhancements";

import "../public-menu.css";

/** `id` de la raíz de la carta (lo usa `MenuEnhancements`). */
export const MENU_ROOT_ID = "carta";

/**
 * Raíz de toda plantilla (specs/plantillas-carta-v2/spec.md §3.3.1): `id="carta"`, `lang`,
 * clase `pm`, colores del negocio (`style` + `data-menu-colors` + `data-theme-scope` con el
 * tono de la plantilla), `data-template`, `data-menu-font`, el CSS de <html>/<body> (fondo y
 * `color-scheme`) y la isla `MenuEnhancements`.
 *
 * Por defecto ocupa al menos la pantalla con el fondo y el texto de la página; la plantilla
 * añade (o sustituye, vía `cn`) sus clases con `className`. Universal: sin hooks ni async.
 */
export function MenuRoot({
  template,
  lang,
  colors,
  font,
  className,
  children,
}: {
  /** Id de la plantilla (`data-template`). */
  template: string;
  lang: AppLanguage;
  colors: MenuColors;
  font: MenuFont;
  className?: string;
  children: ReactNode;
}) {
  const bodyKey = menuBodyKey(colors);
  return (
    // `lang` también aquí: en /c/* `DocumentLang` (página) fija además <html lang>; la vista previa
    // del panel pinta esta raíz en el cliente y solo cuenta con este atributo.
    <div
      id={MENU_ROOT_ID}
      lang={lang}
      className={cn("pm min-h-dvh flex-[1_0_auto] bg-background text-foreground", className)}
      data-template={template}
      {...menuColorAttributes(colors)}
      data-menu-font={font}
      data-menu-body={bodyKey}
      style={menuColorStyle(colors) as CSSProperties}
    >
      {/* Fondo de la página también al estirar el scroll y `color-scheme` del tono de la plantilla
          (el body está fuera de la raíz). React lo sube al <head> y deduplica por `href`; son
          colores calculados (#RRGGBB), sin texto del usuario. */}
      <style href={`menu-body-${bodyKey}`} precedence="default">
        {menuBodyCss(colors)}
      </style>
      {children}
      <MenuEnhancements rootId={MENU_ROOT_ID} />
    </div>
  );
}
