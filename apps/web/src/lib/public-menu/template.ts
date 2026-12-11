import { MENU_FONTS, type MenuFont } from "@cartela/shared/business";

import type { MenuTemplateId } from "@/lib/menu-colors";

/** Plantillas incluidas en el plan gratuito (las únicas con diseño implementado). */
export const FREE_MENU_TEMPLATES = ["clasica", "moderna", "minimal"] as const satisfies readonly MenuTemplateId[];

export const DEFAULT_MENU_TEMPLATE: MenuTemplateId = "clasica";

/**
 * Plantilla con la que se pinta la carta. Premium (`pizarra`, `terraza`), desconocida o
 * vacía → `clasica` (el trigger de la BD ya impide premium en plan `free`, esto es la red).
 */
export function resolveMenuTemplate(templateId: string | null | undefined): MenuTemplateId {
  return (FREE_MENU_TEMPLATES as readonly string[]).includes(templateId ?? "")
    ? (templateId as MenuTemplateId)
    : DEFAULT_MENU_TEMPLATE;
}

/** Tipografía de los títulos de cada plantilla cuando el negocio no ha elegido otra (`font_family` nulo). */
export const TEMPLATE_HEADING_FONT: Record<MenuTemplateId, MenuFont> = {
  clasica: "serif",
  moderna: "sans",
  minimal: "sans",
};

/** `font_family` válido o `null` (= la de la plantilla). */
export function toMenuFont(value: unknown): MenuFont | null {
  return (MENU_FONTS as readonly unknown[]).includes(value) ? (value as MenuFont) : null;
}

/** Tipografía efectiva de los títulos: la elegida o, si no hay (o no es válida), la de la plantilla. */
export function resolveMenuFont(template: MenuTemplateId, font: string | null | undefined): MenuFont {
  return toMenuFont(font) ?? TEMPLATE_HEADING_FONT[template];
}
