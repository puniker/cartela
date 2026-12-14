/**
 * Validación de los ajustes del local (`/panel/ajustes`, `/panel/carta/idiomas` y `/panel/diseno`). Pura: se usa en el cliente para
 * dar errores al momento y en la server action como barrera antes de llamar a la API
 * (`PATCH /v1/businesses/:id`, que sigue siendo quien manda).
 *
 * Solo se aceptan los campos que admite `updateBusinessRequestSchema` de `@cartela/shared`.
 * Cualquier otra clave que llegue del cliente se ignora.
 */
import {
  BUSINESS_NAME_MAX_LENGTH,
  HEX_COLOR_PATTERN,
  LOCATION_MAX_LENGTH,
  MENU_FONTS,
  type MenuFont,
} from "@cartela/shared/business";
import { BASE_LANGUAGE, isAppLanguage, normalizeEnabledLanguages, type AppLanguage } from "@cartela/shared/languages";

import { mapFieldErrors } from "@/lib/errors";
import { isMenuTemplateId, MENU_TEMPLATE_IDS } from "@/lib/public-menu/template";
import { getSlugProblem, SLUG_PROBLEM_MESSAGES } from "@/lib/slug";

/** Campos del negocio que el panel puede actualizar (sin `logo_path`: va por `setBusinessLogoAction`). */
export const SETTINGS_COLUMNS = [
  "name",
  "slug",
  "location",
  "template_id",
  "primary_color",
  "accent_color",
  "background_color",
  "font_family",
  "default_language",
  "enabled_languages",
  "is_published",
] as const;

export type SettingsColumn = (typeof SETTINGS_COLUMNS)[number];

/** Cambios ya validados y normalizados: el cuerpo de `PATCH /v1/businesses/:id`. */
export type BusinessSettingsUpdate = {
  name?: string;
  slug?: string;
  location?: string | null;
  template_id?: string;
  primary_color?: string;
  /** `null` = automático. */
  accent_color?: string | null;
  /** `null` = automático. */
  background_color?: string | null;
  /** `null` = la de la plantilla. */
  font_family?: MenuFont | null;
  default_language?: AppLanguage;
  enabled_languages?: AppLanguage[];
  is_published?: boolean;
};

/** Lo que envía el cliente: cada sección del panel manda solo sus campos. */
export type BusinessSettingsPatch = {
  name?: string;
  slug?: string;
  location?: string | null;
  template_id?: string;
  primary_color?: string;
  accent_color?: string | null;
  background_color?: string | null;
  font_family?: string | null;
  default_language?: string;
  enabled_languages?: string[];
  is_published?: boolean;
};


/** Plantilla con diseño implementado (manifiestos de `components/public-menu/templates/`). */
export { isMenuTemplateId };

/**
 * Muestras del «Color del local» (Pencil, «Diseño de la carta»): tonos medios-oscuros que
 * funcionan como texto y como fondo de botón. Excepción de hex documentada en
 * design/sistema-visual.md §3.1 (muestras del selector de color).
 */
export const COLOR_SWATCHES: readonly { hex: string; name: string }[] = [
  { hex: "#1D4D3A", name: "Verde botella" },
  { hex: "#7A1F2B", name: "Granate" },
  { hex: "#1F3F8F", name: "Azul" },
  { hex: "#A8452A", name: "Teja" },
  { hex: "#8A6A12", name: "Mostaza" },
  { hex: "#5B2A86", name: "Morado" },
  { hex: "#1E2A1C", name: "Casi negro" },
];

/**
 * Muestras del color de fondo de la carta (specs/diseno-carta/spec.md §9.4): seis claras y dos
 * oscuras. Excepción de hex documentada en design/sistema-visual.md §3.1 (muestras del selector).
 */
export const BACKGROUND_SWATCHES: readonly { hex: string; name: string }[] = [
  { hex: "#FBF7EF", name: "Crema" },
  { hex: "#F3EBDD", name: "Arena" },
  { hex: "#EEF2EA", name: "Salvia" },
  { hex: "#EEF4F8", name: "Celeste" },
  { hex: "#F8EEEE", name: "Rosa palo" },
  { hex: "#F2F2F0", name: "Gris perla" },
  { hex: "#2B2F36", name: "Pizarra" },
  { hex: "#16302A", name: "Verde noche" },
];

export function isMenuFont(value: unknown): value is MenuFont {
  return (MENU_FONTS as readonly unknown[]).includes(value);
}

export type TemplateOption = {
  id: string;
  name: string;
  description: string | null;
  is_premium: boolean;
  position: number;
};

/** Estado actual del negocio necesario para validar combinaciones (idiomas). */
export type SettingsContext = {
  current: { enabled_languages: readonly AppLanguage[]; default_language: AppLanguage };
  /** Catálogo de plantillas. Si se omite, solo se aceptan las gratuitas conocidas. */
  templates?: readonly Pick<TemplateOption, "id" | "is_premium">[];
};

export type SettingsValidation =
  | { ok: true; update: BusinessSettingsUpdate }
  | { ok: false; fieldErrors: Partial<Record<SettingsColumn, string>> };

export const SETTINGS_MESSAGES = {
  nameRequired: "Escribe el nombre del local.",
  nameTooLong: `Máximo ${BUSINESS_NAME_MAX_LENGTH} caracteres.`,
  locationTooLong: `Máximo ${LOCATION_MAX_LENGTH} caracteres.`,
  templateUnknown: "Elige una de las plantillas disponibles.",
  templatePremium: "Esa plantilla todavía no está disponible. Elige una de las demás.",
  colorInvalid: "Escribe el color con el formato #RRGGBB, por ejemplo #1F4E79.",
  fontInvalid: "Elige una de las tipografías disponibles.",
  languagesInvalid: "Algún idioma no es válido.",
  spanishRequired: "El castellano siempre está activo: es el idioma base de la carta.",
  defaultNotEnabled: "El idioma por defecto tiene que ser uno de los idiomas activos.",
  publishedInvalid: "Indica si la carta está publicada.",
  noChanges: "No hay cambios que guardar.",
} as const;

/** Ordena según el orden canónico y quita duplicados; `null` si algún valor no es un idioma válido. */
export function normalizeLanguages(values: unknown): AppLanguage[] | null {
  if (!Array.isArray(values) || !values.every(isAppLanguage)) return null;
  return normalizeEnabledLanguages(values);
}

export function normalizeHexColor(value: string): string | null {
  const v = value.trim();
  return HEX_COLOR_PATTERN.test(v) ? v.toUpperCase() : null;
}

/**
 * Valida y normaliza un parche de ajustes. Devuelve solo columnas permitidas.
 * Las claves ausentes (`undefined`) no se tocan.
 */
export function validateSettingsPatch(patch: unknown, context: SettingsContext): SettingsValidation {
  const input = (patch && typeof patch === "object" ? patch : {}) as Record<string, unknown>;
  const update: BusinessSettingsUpdate = {};
  const fieldErrors: Partial<Record<SettingsColumn, string>> = {};

  if (input.name !== undefined) {
    const name = typeof input.name === "string" ? input.name.trim() : "";
    if (!name) fieldErrors.name = SETTINGS_MESSAGES.nameRequired;
    else if (name.length > BUSINESS_NAME_MAX_LENGTH) fieldErrors.name = SETTINGS_MESSAGES.nameTooLong;
    else update.name = name;
  }

  if (input.location !== undefined) {
    if (input.location !== null && typeof input.location !== "string") {
      fieldErrors.location = SETTINGS_MESSAGES.locationTooLong;
    } else {
      const location = (input.location ?? "").trim();
      if (location.length > LOCATION_MAX_LENGTH) fieldErrors.location = SETTINGS_MESSAGES.locationTooLong;
      else update.location = location || null;
    }
  }

  if (input.slug !== undefined) {
    const slug = typeof input.slug === "string" ? input.slug.trim().toLowerCase() : "";
    const problem = getSlugProblem(slug);
    if (problem) fieldErrors.slug = SLUG_PROBLEM_MESSAGES[problem];
    else update.slug = slug;
  }

  if (input.template_id !== undefined) {
    const id = typeof input.template_id === "string" ? input.template_id : "";
    // Sin catálogo de la API: las implementadas, como gratuitas (la API valida de nuevo).
    const catalog = context.templates ?? MENU_TEMPLATE_IDS.map((t) => ({ id: t, is_premium: false }));
    const template = catalog.find((t) => t.id === id);
    if (!template) fieldErrors.template_id = SETTINGS_MESSAGES.templateUnknown;
    else if (template.is_premium) fieldErrors.template_id = SETTINGS_MESSAGES.templatePremium;
    // Gratuita en la BD pero sin diseño en la web: no se ofrece ni se guarda.
    else if (!isMenuTemplateId(id)) fieldErrors.template_id = SETTINGS_MESSAGES.templateUnknown;
    else update.template_id = id;
  }

  if (input.primary_color !== undefined) {
    const color = typeof input.primary_color === "string" ? normalizeHexColor(input.primary_color) : null;
    if (!color) fieldErrors.primary_color = SETTINGS_MESSAGES.colorInvalid;
    else update.primary_color = color;
  }

  // Acento y fondo: `null` = automático; un string tiene que ser #RRGGBB.
  for (const key of ["accent_color", "background_color"] as const) {
    const value = input[key];
    if (value === undefined) continue;
    if (value === null) {
      update[key] = null;
      continue;
    }
    const color = typeof value === "string" ? normalizeHexColor(value) : null;
    if (!color) fieldErrors[key] = SETTINGS_MESSAGES.colorInvalid;
    else update[key] = color;
  }

  if (input.font_family !== undefined) {
    if (input.font_family === null) update.font_family = null;
    else if (isMenuFont(input.font_family)) update.font_family = input.font_family;
    else fieldErrors.font_family = SETTINGS_MESSAGES.fontInvalid;
  }

  if (input.enabled_languages !== undefined || input.default_language !== undefined) {
    const enabled =
      input.enabled_languages !== undefined
        ? normalizeLanguages(input.enabled_languages)
        : [...context.current.enabled_languages];
    const defaultLanguage =
      input.default_language !== undefined ? input.default_language : context.current.default_language;

    if (!enabled) {
      fieldErrors.enabled_languages = SETTINGS_MESSAGES.languagesInvalid;
    } else if (!enabled.includes(BASE_LANGUAGE)) {
      fieldErrors.enabled_languages = SETTINGS_MESSAGES.spanishRequired;
    } else if (!isAppLanguage(defaultLanguage) || !enabled.includes(defaultLanguage)) {
      fieldErrors.default_language = SETTINGS_MESSAGES.defaultNotEnabled;
    } else {
      if (input.enabled_languages !== undefined) update.enabled_languages = enabled;
      if (input.default_language !== undefined) update.default_language = defaultLanguage;
    }
  }

  if (input.is_published !== undefined) {
    if (typeof input.is_published !== "boolean") fieldErrors.is_published = SETTINGS_MESSAGES.publishedInvalid;
    else update.is_published = input.is_published;
  }

  if (Object.keys(fieldErrors).length > 0) return { ok: false, fieldErrors };
  return { ok: true, update };
}

/** Campo del formulario al que pertenece cada código de error de `PATCH /v1/businesses/:id`. */
const FIELD_BY_CODE: Partial<Record<string, SettingsColumn>> = {
  slug_taken: "slug",
  slug_invalid: "slug",
  slug_reserved: "slug",
  invalid_name: "name",
  invalid_location: "location",
  premium_template: "template_id",
  template_not_found: "template_id",
  // Sin `field_errors`, el color es el principal (acento y fondo llegan siempre con su campo).
  invalid_color: "primary_color",
  invalid_font: "font_family",
  invalid_languages: "default_language",
};

/**
 * Errores por campo de un error de la API: los `field_errors` traducidos y, si la API no
 * indica ninguno, el campo que corresponde al código (con `message`). `undefined` si no hay.
 */
export function settingsFieldErrors(
  code: string,
  apiFieldErrors: Record<string, string> | null | undefined,
  message: string,
): Partial<Record<SettingsColumn, string>> | undefined {
  const fields = mapFieldErrors(apiFieldErrors) as Partial<Record<SettingsColumn, string>>;
  const field = FIELD_BY_CODE[code];
  if (field && Object.keys(fields).length === 0) fields[field] = message;
  return Object.keys(fields).length ? fields : undefined;
}
