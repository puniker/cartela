import { z } from "zod";

import {
  BUSINESS_NAME_MAX_LENGTH,
  HEX_COLOR_PATTERN,
  LOCATION_MAX_LENGTH,
  MENU_FONTS,
  TEMPLATE_ID_MAX_LENGTH,
  type BusinessPlan,
  type MenuFont,
} from "../business";
import type { AppLanguage } from "../languages";
import type { MemberRole } from "../roles";
import { setImagePathRequestSchema, uuidSchema } from "./common";
import { appLanguageSchema, enabledLanguagesSchema, slugSchema } from "./fields";

// -----------------------------------------------------------------------------
// Tipos de respuesta
// -----------------------------------------------------------------------------

export type BusinessSummary = {
  id: string;
  name: string;
  slug: string;
  logo_path: string | null;
  location: string | null;
  template_id: string;
  primary_color: string;
  /** `null` = automático (el color principal). */
  accent_color: string | null;
  /** `null` = automático (fondos del tema). */
  background_color: string | null;
  /** `null` = automático (la tipografía de la plantilla). */
  font_family: MenuFont | null;
  default_language: AppLanguage;
  /** Sin duplicados, en orden canónico y siempre con `es`. */
  enabled_languages: AppLanguage[];
  plan: BusinessPlan;
  is_published: boolean;
  /** Volver a poner disponibles los platos agotados cada día a las 06:00 (Europe/Madrid). */
  daily_reset_enabled: boolean;
};

export type Membership = { role: MemberRole; business: BusinessSummary };

/** `PATCH /v1/businesses/:businessId`: `previous_slug` solo si el slug ha cambiado. */
export type UpdateBusinessResponse = { business: BusinessSummary; previous_slug: string | null };

export type SlugAvailabilityReason = "slug_invalid" | "slug_reserved" | "slug_taken";

export type SlugAvailabilityResponse = { available: boolean; reason: SlugAvailabilityReason | null };

// -----------------------------------------------------------------------------
// Campos
// -----------------------------------------------------------------------------

/** Nombre del local: 1–80 caracteres tras recortar. */
export const businessNameSchema = z
  .string({ error: "invalid_name" })
  .trim()
  .min(1, { error: "invalid_name" })
  .max(BUSINESS_NAME_MAX_LENGTH, { error: "invalid_name" });

/** Ubicación opcional: ≤ 200 caracteres tras recortar; vacía → `null`. */
export const locationSchema = z
  .string({ error: "invalid_location" })
  .trim()
  .max(LOCATION_MAX_LENGTH, { error: "invalid_location" })
  .nullable()
  .transform((value) => (value ? value : null));

/** Color `#RRGGBB`; sale en mayúsculas. */
export const primaryColorSchema = z
  .string({ error: "invalid_color" })
  .trim()
  .regex(HEX_COLOR_PATTERN, { error: "invalid_color" })
  .toUpperCase();

/** `#RRGGBB` o `null` (= automático); sale en mayúsculas. */
export const optionalColorSchema = primaryColorSchema.nullable();

/** Tipografía de los títulos de la carta o `null` (= la de la plantilla). */
export const menuFontSchema = z.enum(MENU_FONTS, { error: "invalid_font" }).nullable();

/** Id de plantilla; que exista y que el plan la permita lo decide la API. */
export const templateIdSchema = z
  .string({ error: "template_not_found" })
  .min(1, { error: "template_not_found" })
  .max(TEMPLATE_ID_MAX_LENGTH, { error: "template_not_found" });

// -----------------------------------------------------------------------------
// Requests
// -----------------------------------------------------------------------------

export const businessIdParamsSchema = z.object({
  businessId: uuidSchema("not_member"),
});
export type BusinessIdParams = z.input<typeof businessIdParamsSchema>;

/** `POST /v1/businesses`: el creador queda como `admin`; plan `free`, plantilla `DEFAULT_TEMPLATE_ID`. */
export const createBusinessRequestSchema = z.object({
  name: businessNameSchema,
  slug: slugSchema,
  location: locationSchema.optional(),
});
export type CreateBusinessRequest = z.input<typeof createBusinessRequestSchema>;

/**
 * `PATCH /v1/businesses/:businessId`: solo las claves presentes cambian (las desconocidas se
 * ignoran). La API comprueba además: slug libre, plantilla existente y permitida por el plan,
 * y `default_language` ∈ `enabled_languages` (con el estado actual si falta alguno).
 */
export const updateBusinessRequestSchema = z.object({
  name: businessNameSchema.optional(),
  slug: slugSchema.optional(),
  location: locationSchema.optional(),
  template_id: templateIdSchema.optional(),
  primary_color: primaryColorSchema.optional(),
  accent_color: optionalColorSchema.optional(),
  background_color: optionalColorSchema.optional(),
  font_family: menuFontSchema.optional(),
  default_language: appLanguageSchema.optional(),
  enabled_languages: enabledLanguagesSchema.optional(),
  is_published: z.boolean().optional(),
});
export type UpdateBusinessRequest = z.input<typeof updateBusinessRequestSchema>;

/** `PUT /v1/businesses/:businessId/logo`: la clave debe estar en `logos/{businessId}/` y existir. */
export const setBusinessLogoRequestSchema = setImagePathRequestSchema;
export type SetBusinessLogoRequest = z.input<typeof setBusinessLogoRequestSchema>;

/**
 * `PUT /v1/businesses/:businessId/daily-reset`: activa o desactiva el reinicio diario de
 * agotados. Es disponibilidad de la carta: basta el permiso `menu:write` (también personal).
 * Al activarlo, el primer reinicio es el de la próxima mañana (nunca el mismo día).
 */
export const setDailyResetRequestSchema = z.object({
  daily_reset_enabled: z.boolean({ error: "validation_failed" }),
});
export type SetDailyResetRequest = z.input<typeof setDailyResetRequestSchema>;

/**
 * `GET /v1/slugs/availability?slug=&business_id=`. El slug se evalúa en la respuesta
 * (`reason`), no como error; `business_id` solo cuenta si el usuario es miembro.
 */
export const slugAvailabilityQuerySchema = z.object({
  slug: z.string().max(1000),
  business_id: uuidSchema("validation_failed").optional(),
});
export type SlugAvailabilityQuery = z.input<typeof slugAvailabilityQuerySchema>;
