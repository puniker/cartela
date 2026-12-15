/**
 * Borrador de la página Diseño (`/panel/diseno`, specs/diseno-carta/spec.md §9). Puro: lo usa
 * el editor en el cliente y se prueba sin React. Nada llega a la carta pública hasta guardar.
 */
import type { MenuFont } from "@cartela/shared/business";
import type { BusinessSummary } from "@cartela/shared/schemas";

import { getLogoUrl } from "@/lib/api/files";
import { DEFAULT_PRIMARY, normalizeOptionalHex } from "@/lib/menu-colors";
import {
  defaultMenuFont,
  getMenuTemplateEditable,
  MENU_TEMPLATE_MANIFESTS,
  resolveMenuFont,
  resolveMenuTemplate,
  toMenuFont,
  type MenuTemplateId,
} from "@/lib/public-menu/template";
import type { BusinessSettingsPatch } from "@/lib/settings/validation";

import type { DesignPreviewDraft } from "./preview-protocol";

/** Valores del diseño que van por `PATCH /v1/businesses/:id`. `null` = automático. */
export type DesignValues = {
  template: string;
  primary: string;
  accent: string | null;
  background: string | null;
  font: MenuFont | null;
};

/** Valores guardados del negocio, normalizados (colores en mayúsculas; inválidos → automático). */
export function designValuesFrom(
  business: Pick<BusinessSummary, "template_id" | "primary_color" | "accent_color" | "background_color" | "font_family">,
): DesignValues {
  return {
    template: business.template_id,
    primary: normalizeOptionalHex(business.primary_color) ?? DEFAULT_PRIMARY,
    accent: normalizeOptionalHex(business.accent_color),
    background: normalizeOptionalHex(business.background_color),
    font: toMenuFont(business.font_family),
  };
}

/**
 * Borrador de la vista previa = diseño GUARDADO del negocio («Ver como cliente»: la carta tal cual
 * está publicada). Plantilla sin implementar → la de respaldo, como en la carta pública.
 */
export function savedDesignDraft(
  business: Pick<
    BusinessSummary,
    "template_id" | "primary_color" | "accent_color" | "background_color" | "font_family" | "logo_path"
  >,
): DesignPreviewDraft {
  const values = designValuesFrom(business);
  const template = resolveMenuTemplate(values.template);
  return {
    template,
    ...previewDesignFor(template, values),
    logoUrl: getLogoUrl(business.logo_path),
  };
}

/**
 * Cuerpo del `PATCH`: solo lo que ha cambiado respecto a lo guardado. Acento, fondo y
 * tipografía van como `null` en automático. Sin catálogo de plantillas no se envía `template_id`.
 */
export function designPatch(
  draft: DesignValues,
  saved: DesignValues,
  options: { includeTemplate: boolean },
): BusinessSettingsPatch {
  const patch: BusinessSettingsPatch = {};
  if (options.includeTemplate && draft.template !== saved.template) patch.template_id = draft.template;
  if (draft.primary !== saved.primary) patch.primary_color = draft.primary;
  if (draft.accent !== saved.accent) patch.accent_color = draft.accent;
  if (draft.background !== saved.background) patch.background_color = draft.background;
  if (draft.font !== saved.font) patch.font_family = draft.font;
  return patch;
}

/** El borrador difiere de lo guardado. */
export function isDesignDirty(draft: DesignValues, saved: DesignValues, options: { includeTemplate: boolean }): boolean {
  return Object.keys(designPatch(draft, saved, options)).length > 0;
}

/** Une una lista en castellano: «A», «A y B», «A, B y C». */
export function joinWithAnd(items: readonly string[]): string {
  if (items.length <= 1) return items[0] ?? "";
  return `${items.slice(0, -1).join(", ")} y ${items[items.length - 1]}`;
}

/**
 * Texto de la barra «Publicar diseño» (Pencil): qué ha cambiado y que los clientes aún ven lo
 * anterior. `null` sin cambios. Los tres colores cuentan como «el color».
 */
export function changeSummary(
  draft: DesignValues,
  saved: DesignValues,
  options: { includeTemplate: boolean },
): string | null {
  const patch = designPatch(draft, saved, options);
  const parts: string[] = [];
  if (patch.template_id !== undefined) parts.push("la plantilla");
  if (patch.primary_color !== undefined || patch.accent_color !== undefined || patch.background_color !== undefined) {
    parts.push("el color");
  }
  if (patch.font_family !== undefined) parts.push("la letra de los títulos");
  if (parts.length === 0) return null;
  return `Has cambiado ${joinWithAnd(parts)}. Tus clientes aún ven el diseño anterior.`;
}

/**
 * Texto de la barra inferior mientras se mira una plantilla «Próximamente» (spec rediseno-v4 D6).
 * La vista previa no la pinta (aún no está diseñada): muestra un aviso, así que no se dice «con tu
 * carta» como en el diseño.
 */
export function comingSoonBarText(viewingName: string, inUseName: string): string {
  return `Estás viendo ${viewingName}. Aún no se puede aplicar: tus clientes siguen viendo ${inUseName}.`;
}

/** Nombre de cada plantilla implementada si no hay catálogo (el catálogo de la API manda). Sale de los manifiestos. */
export const TEMPLATE_NAMES: Record<MenuTemplateId, string> = Object.fromEntries(
  MENU_TEMPLATE_MANIFESTS.map((m) => [m.id, m.name]),
) as Record<MenuTemplateId, string>;

/**
 * Letra de los títulos (spec rediseno-v4 D7): Clásica / Moderna / Redondeada = `font_family`
 * `serif` / `sans` / `rounded`. Cada plantilla las pinta con sus tipos. `null` (automático) = la
 * de la plantilla: en el selector se marca esa, sin guardarla.
 */
export const FONT_OPTIONS: readonly { value: MenuFont; name: string }[] = [
  { value: "serif", name: "Clásica" },
  { value: "sans", name: "Moderna" },
  { value: "rounded", name: "Redondeada" },
];

/** Nombre visible de cada letra. */
export const FONT_NAMES: Record<MenuFont, string> = { serif: "Clásica", sans: "Moderna", rounded: "Redondeada" };

/** Clase de Tailwind de cada letra (muestras «Croquetas» del selector). */
export const FONT_CLASSES: Record<MenuFont, string> = {
  serif: "font-serif",
  sans: "font-sans",
  rounded: "font-rounded",
};

/** Letra marcada en el selector: la elegida (si la plantilla la permite) o, si no, la de la plantilla. */
export function shownFont(font: MenuFont | null, template: MenuTemplateId): MenuFont {
  return resolveMenuFont(template, font);
}

/** Línea de ayuda en automático: «Automático: la letra de Mantel (Clásica).» */
export function autoFontLine(template: MenuTemplateId, templateName: string): string {
  return `Automático: la letra de ${templateName} (${FONT_NAMES[defaultMenuFont(template)]}).`;
}

/**
 * Descripción accesible de la vista previa (§9.7), tras «Vista previa». La vista previa es la
 * carta real (o la de ejemplo, que el panel avisa con texto visible) con el borrador.
 */
export function previewSummary(input: {
  templateName: string;
  primary: string;
  accent: string | null;
  background: string | null;
  font: MenuFont | null;
  hasLogo: boolean;
}): string {
  const fontName = input.font ? FONT_NAMES[input.font] : "la de la plantilla";
  return (
    `: plantilla ${input.templateName}, color del local ${input.primary}, ` +
    `acento ${input.accent ?? "automático"}, fondo ${input.background ?? "automático"}, ` +
    `letra ${fontName}${input.hasLogo ? ", con logo" : ""}. ` +
    "Es tu carta con los cambios sin guardar, dentro de un móvil."
  );
}

/**
 * Lo que sale hacia la vista previa: solo los parámetros que la plantilla declara. El resto va como
 * automático (`null`; el color del local, el por defecto) y el borrador no se toca.
 */
export function previewDesignFor(
  template: MenuTemplateId,
  draft: Pick<DesignValues, "primary" | "accent" | "background" | "font">,
): Pick<DesignPreviewDraft, "primary" | "accent" | "background" | "font"> {
  const editable = getMenuTemplateEditable(template);
  return {
    primary: editable.primary ? draft.primary : DEFAULT_PRIMARY,
    accent: editable.accent ? draft.accent : null,
    background: editable.background ? draft.background : null,
    font: draft.font !== null && editable.fonts.includes(draft.font) ? draft.font : null,
  };
}

/** El `font` guardado no lo permite la plantilla: se usa la de la plantilla sin perderlo. */
export function isFontIgnored(font: MenuFont | null, template: MenuTemplateId): boolean {
  return font !== null && !getMenuTemplateEditable(template).fonts.includes(font);
}
