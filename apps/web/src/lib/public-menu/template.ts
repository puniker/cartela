/**
 * Metadatos de las plantillas de carta: la API de la web sobre los manifiestos de
 * `components/public-menu/templates/` (uno por plantilla, enumerados en `catalog.ts`). Ningún
 * fichero común conoce ids de plantillas: todo sale de aquí.
 *
 * Reparto con la BD (tabla `templates`, catálogo de la API): la BD manda en disponibilidad,
 * `is_premium`, orden, nombre y descripción visibles; el manifiesto, en implementación, paleta
 * base, tipografía por defecto y nombre/descripción de respaldo.
 */
import { MENU_FONTS, type MenuFont } from "@cartela/shared/business";

import {
  editableParamsOf,
  type MenuTemplateEditable,
  type MenuTemplateManifest,
} from "@/components/public-menu/templates/define-template";
import {
  MENU_TEMPLATE_MANIFESTS,
  type ImplementedMenuTemplate,
} from "@/components/public-menu/templates/manifests";
import type { MenuTemplateGround } from "@/lib/menu-colors";

export { MENU_TEMPLATE_MANIFESTS, type ImplementedMenuTemplate };

/** Id de una plantilla implementada (unión derivada de los manifiestos). */
export type MenuTemplateId = ImplementedMenuTemplate["id"];

/** Ids de las plantillas implementadas, en el orden de `MENU_TEMPLATE_MANIFESTS`. */
export const MENU_TEMPLATE_IDS: readonly MenuTemplateId[] = MENU_TEMPLATE_MANIFESTS.map((m) => m.id);

const BY_ID: ReadonlyMap<string, ImplementedMenuTemplate> = new Map(MENU_TEMPLATE_MANIFESTS.map((m) => [m.id, m]));

/** La plantilla de respaldo (`isDefault`; el test de conformidad exige exactamente una). */
function findDefaultManifest(): ImplementedMenuTemplate {
  const manifest =
    MENU_TEMPLATE_MANIFESTS.find((m) => (m as MenuTemplateManifest).isDefault) ?? MENU_TEMPLATE_MANIFESTS[0];
  if (!manifest) throw new Error("No hay plantillas de carta en components/public-menu/templates/catalog.ts");
  return manifest;
}

const DEFAULT_MANIFEST = findDefaultManifest();

/** Plantilla con la que se pinta una carta si la suya no está implementada. */
export const DEFAULT_MENU_TEMPLATE: MenuTemplateId = DEFAULT_MANIFEST.id;

/** `value` es el id de una plantilla implementada (gratuita o, en el futuro, premium). */
export function isMenuTemplateId(value: unknown): value is MenuTemplateId {
  return typeof value === "string" && BY_ID.has(value);
}

/** Manifiesto de una plantilla implementada, o `undefined`. */
export function getMenuTemplate(id: string | null | undefined): ImplementedMenuTemplate | undefined {
  return id ? BY_ID.get(id) : undefined;
}

/**
 * Plantilla con la que se pinta la carta: la del negocio si está implementada; si no (premium
 * sin diseño, desconocida o vacía), la de respaldo. La restricción de plan es de la API.
 */
export function resolveMenuTemplate(templateId: string | null | undefined): MenuTemplateId {
  return isMenuTemplateId(templateId) ? templateId : DEFAULT_MENU_TEMPLATE;
}

/** Paleta base de una plantilla (spec §4.1); id no implementado → la de respaldo. */
export function getMenuTemplateGround(id: string | null | undefined): MenuTemplateGround {
  return (getMenuTemplate(id) ?? DEFAULT_MANIFEST).ground;
}

/** Tipografía de los títulos por defecto de una plantilla; id no implementado → la de respaldo. */
export function defaultMenuFont(id: string | null | undefined): MenuFont {
  return (getMenuTemplate(id) ?? DEFAULT_MANIFEST).headingFont;
}

/** `font_family` válido o `null` (= la de la plantilla). */
export function toMenuFont(value: unknown): MenuFont | null {
  return (MENU_FONTS as readonly unknown[]).includes(value) ? (value as MenuFont) : null;
}

/** Tipografía efectiva de los títulos: la elegida si es válida y la plantilla la permite; si no, la de la plantilla. */
export function resolveMenuFont(template: string | null | undefined, font: string | null | undefined): MenuFont {
  const chosen = toMenuFont(font);
  return chosen !== null && getMenuTemplateEditable(template).fonts.includes(chosen) ? chosen : defaultMenuFont(template);
}

/** Parámetros que Diseño deja editar en una plantilla (nada si no los declara); id no implementado → los de la de respaldo. */
export function getMenuTemplateEditable(id: string | null | undefined): MenuTemplateEditable {
  return editableParamsOf(getMenuTemplate(id) ?? DEFAULT_MANIFEST);
}

/** Valores de diseño del negocio tal como están guardados (`null` = automático). */
export type MenuDesignValues = {
  primary: string | null | undefined;
  accent: string | null | undefined;
  background: string | null | undefined;
  font: string | null | undefined;
};

/**
 * Diseño efectivo de la carta: ignora lo que la plantilla no declara (color, acento y fondo → `null`;
 * letra no permitida → `headingFont`). No toca la BD: el valor guardado se conserva.
 */
export function resolveMenuDesign(
  template: string | null | undefined,
  values: MenuDesignValues,
): { primary: string | null; accent: string | null; background: string | null; font: MenuFont } {
  const editable = getMenuTemplateEditable(template);
  const font = toMenuFont(values.font);
  return {
    primary: editable.primary ? (values.primary ?? null) : null,
    accent: editable.accent ? (values.accent ?? null) : null,
    background: editable.background ? (values.background ?? null) : null,
    font: font !== null && editable.fonts.includes(font) ? font : defaultMenuFont(template),
  };
}
