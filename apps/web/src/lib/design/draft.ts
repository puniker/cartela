/**
 * Borrador de la página Diseño (`/panel/diseno`, specs/diseno-carta/spec.md §9). Puro: lo usa
 * el editor en el cliente y se prueba sin React. Nada llega a la carta pública hasta guardar.
 */
import type { MenuFont } from "@cartela/shared/business";
import type { BusinessSummary } from "@cartela/shared/schemas";

import { DEFAULT_PRIMARY, normalizeOptionalHex, type MenuTemplateId } from "@/lib/menu-colors";
import { toMenuFont, TEMPLATE_HEADING_FONT } from "@/lib/public-menu/template";
import type { BusinessSettingsPatch } from "@/lib/settings/validation";

/** Valores del diseño que van por `PATCH /v1/businesses/:id`. `null` = automático. */
export type DesignValues = {
  template: string;
  primary: string;
  accent: string | null;
  background: string | null;
  font: MenuFont | null;
};

/** Logo en el borrador: se sube (o se quita) al guardar, no al elegirlo (§9.6). */
export type LogoDraft = { kind: "keep" } | { kind: "new"; file: File; url: string } | { kind: "remove" };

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

/** El borrador difiere de lo guardado (incluido el logo). */
export function isDesignDirty(
  draft: DesignValues,
  saved: DesignValues,
  logo: LogoDraft,
  options: { includeTemplate: boolean },
): boolean {
  return logo.kind !== "keep" || Object.keys(designPatch(draft, saved, options)).length > 0;
}

/** Nombre de cada plantilla gratuita si no hay catálogo (el catálogo de la API manda). */
export const TEMPLATE_NAMES: Record<MenuTemplateId, string> = {
  clasica: "Clásica",
  moderna: "Moderna",
  minimal: "Minimal",
};

/** Opción de tipografía en el selector: `auto` ↔ `null` al guardar. */
export type FontChoice = "auto" | MenuFont;

export const FONT_OPTIONS: readonly { value: FontChoice; name: string; line?: string }[] = [
  { value: "auto", name: "Según la plantilla" },
  { value: "serif", name: "Serif", line: "Clásica y elegante." },
  { value: "sans", name: "Sans", line: "Limpia y actual." },
  { value: "rounded", name: "Redondeada", line: "Cercana y desenfadada." },
];

/** Nombre corto de cada tipografía en «Ahora: Serif (Clásica)». */
export const FONT_SHORT_NAMES: Record<MenuFont, string> = { serif: "Serif", sans: "Sans", rounded: "Redondeada" };

/** Clase de Tailwind de cada tipografía (muestras del selector). */
export const FONT_CLASSES: Record<MenuFont, string> = {
  serif: "font-serif",
  sans: "font-sans",
  rounded: "font-rounded",
};

export function fontChoiceOf(font: MenuFont | null): FontChoice {
  return font ?? "auto";
}

export function fontFromChoice(choice: string): MenuFont | null {
  return choice === "auto" ? null : toMenuFont(choice);
}

/** «Ahora: Serif (Clásica)»: la tipografía que da la plantilla en automático. */
export function autoFontLine(template: MenuTemplateId, templateName: string): string {
  return `Ahora: ${FONT_SHORT_NAMES[TEMPLATE_HEADING_FONT[template]]} (${templateName})`;
}

/** Descripción accesible de la vista previa (§9.7), tras «Vista previa». */
export function previewSummary(input: {
  templateName: string;
  primary: string;
  accent: string | null;
  background: string | null;
  font: MenuFont | null;
  theme: "light" | "dark";
  hasLogo: boolean;
}): string {
  const fontName = FONT_OPTIONS.find((o) => o.value === fontChoiceOf(input.font))?.name ?? "";
  return (
    `: plantilla ${input.templateName}, color principal ${input.primary}, ` +
    `acento ${input.accent ?? "automático"}, fondo ${input.background ?? "automático"}, ` +
    `tipografía ${fontName}, tema ${input.theme === "dark" ? "oscuro" : "claro"}${input.hasLogo ? ", con logo" : ""}. ` +
    "Es una muestra; la carta real usa tus categorías y platos."
  );
}
