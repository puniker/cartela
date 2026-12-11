import {
  getLanguageSettingsProblem,
  type AppLanguage,
  type BusinessPlan,
  type MemberRole,
  type MenuFont,
  type Template,
} from "@cartela/shared";

import { DomainError } from "./errors";

export type Business = {
  id: string;
  name: string;
  slug: string;
  /** Clave completa de almacenamiento (`logos/{id}/…`). */
  logoPath: string | null;
  location: string | null;
  templateId: string;
  primaryColor: string;
  /** `null` = automático (el color principal). */
  accentColor: string | null;
  /** `null` = automático (fondos del tema). */
  backgroundColor: string | null;
  /** Tipografía de los títulos de la carta; `null` = la de la plantilla. */
  fontFamily: MenuFont | null;
  defaultLanguage: AppLanguage;
  /** Sin duplicados, en orden canónico y con `es`. */
  enabledLanguages: AppLanguage[];
  plan: BusinessPlan;
  isPublished: boolean;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
};

/** Campos que se pueden cambiar con `PATCH /v1/businesses/:businessId` o el logo. */
export type BusinessChanges = Partial<
  Pick<
    Business,
    | "name"
    | "slug"
    | "location"
    | "templateId"
    | "primaryColor"
    | "accentColor"
    | "backgroundColor"
    | "fontFamily"
    | "defaultLanguage"
    | "enabledLanguages"
    | "isPublished"
    | "logoPath"
  >
>;

export type MembershipWithBusiness = { role: MemberRole; createdAt: string; business: Business };

/** Plantilla premium con plan `free` → `premium_template` (antiguo trigger). */
export function assertTemplateAllowed(plan: BusinessPlan, template: Template | null): Template {
  if (!template) throw new DomainError("template_not_found", "La plantilla no existe.");
  if (plan === "free" && template.is_premium) {
    throw new DomainError("premium_template", "La plantilla seleccionada solo está disponible en el plan de pago.");
  }
  return template;
}

/** `es` siempre activo y `default_language` ∈ `enabled_languages` (antiguos CHECK). */
export function assertLanguageSettings(enabled: readonly AppLanguage[], defaultLanguage: AppLanguage): void {
  if (getLanguageSettingsProblem(enabled, defaultLanguage) !== null) {
    throw new DomainError("invalid_languages", "Los idiomas activos no son válidos.");
  }
}
