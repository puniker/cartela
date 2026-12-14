import { APP_LANGUAGES, BASE_LANGUAGE, isAppLanguage, type AppLanguage } from "@cartela/shared/languages";

import { sortLanguages } from "@/lib/i18n/resolve-language";
import { toTranslations } from "@/lib/i18n/translations";
import { normalizeOptionalHex } from "@/lib/menu-colors";

import { toMenuFont } from "./template";

import type {
  AllergenCatalogEntry,
  PublicMenuBusiness,
  PublicMenuCategory,
  PublicMenuDish,
  PublicMenuResult,
  PublicMenuUnpublishedBusiness,
} from "./types";

/*
 * Normalización defensiva de `GET /v1/public/menus/:slug` y del catálogo de alérgenos.
 * La API ya garantiza casi todo (esquemas de `@cartela/shared` y restricciones de la BD);
 * aquí solo se evita que un dato inesperado rompa el render de la carta.
 */

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function nonEmptyString(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== "" ? value.trim() : null;
}

function toPosition(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

/** El precio llega como número (euros); se aceptan también cadenas numéricas. Negativos → null. */
export function toPrice(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = typeof value === "number" ? value : typeof value === "string" ? Number(value) : Number.NaN;
  return Number.isFinite(n) && n >= 0 ? n : null;
}

function byPosition<T extends { position: number }>(items: T[]): T[] {
  // `sort` es estable: a igual posición se respeta el orden de la API.
  return [...items].sort((a, b) => a.position - b.position);
}

function normalizeLanguages(value: unknown): AppLanguage[] {
  const langs = Array.isArray(value) ? value.filter(isAppLanguage) : [];
  // El contrato exige que `es` esté siempre activo.
  return sortLanguages([BASE_LANGUAGE, ...langs]);
}

function normalizeBusiness(value: unknown): PublicMenuBusiness | null {
  if (!isRecord(value)) return null;
  const id = nonEmptyString(value.id);
  const name = nonEmptyString(value.name);
  const slug = nonEmptyString(value.slug);
  if (!id || !name || !slug) return null;

  const enabledLanguages = normalizeLanguages(value.enabled_languages);
  const defaultLanguage =
    isAppLanguage(value.default_language) && enabledLanguages.includes(value.default_language)
      ? value.default_language
      : BASE_LANGUAGE;

  return {
    id,
    name,
    slug: slug.toLowerCase(),
    logoPath: nonEmptyString(value.logo_path),
    location: nonEmptyString(value.location),
    templateId: nonEmptyString(value.template_id) ?? "",
    primaryColor: nonEmptyString(value.primary_color) ?? "",
    // Opcionales de diseño: ausentes o no válidos → null (= automático, aspecto de siempre).
    accentColor: typeof value.accent_color === "string" ? normalizeOptionalHex(value.accent_color) : null,
    backgroundColor: typeof value.background_color === "string" ? normalizeOptionalHex(value.background_color) : null,
    fontFamily: toMenuFont(value.font_family),
    defaultLanguage,
    enabledLanguages,
  };
}

/** Negocio de `unpublished`: sin id o nombre no se puede pintar (ni etiquetar) → `null`. */
function normalizeUnpublishedBusiness(value: unknown): PublicMenuUnpublishedBusiness | null {
  if (!isRecord(value)) return null;
  const id = nonEmptyString(value.id);
  const name = nonEmptyString(value.name);
  if (!id || !name) return null;
  return {
    id,
    name,
    logoPath: nonEmptyString(value.logo_path),
    primaryColor: nonEmptyString(value.primary_color) ?? "",
    defaultLanguage: isAppLanguage(value.default_language) ? value.default_language : BASE_LANGUAGE,
  };
}

function normalizeDish(value: unknown): PublicMenuDish | null {
  if (!isRecord(value)) return null;
  const id = nonEmptyString(value.id);
  if (!id) return null;
  const allergens = Array.isArray(value.allergens)
    ? [...new Set(value.allergens.filter((code): code is string => typeof code === "string" && code !== ""))]
    : [];
  return {
    id,
    position: toPosition(value.position),
    price: toPrice(value.price),
    imagePath: nonEmptyString(value.image_path),
    translations: toTranslations(value.translations),
    allergens,
    // Solo `false` explícito es agotado: un plato sin el campo (respuesta antigua) se ve disponible.
    soldOut: value.is_available === false,
  };
}

function normalizeCategory(value: unknown): PublicMenuCategory | null {
  if (!isRecord(value)) return null;
  const id = nonEmptyString(value.id);
  if (!id) return null;
  const dishes = Array.isArray(value.dishes)
    ? value.dishes.map(normalizeDish).filter((d): d is PublicMenuDish => d !== null)
    : [];
  return {
    id,
    position: toPosition(value.position),
    translations: toTranslations(value.translations),
    dishes: byPosition(dishes),
  };
}

/** Convierte la respuesta cruda de la API en un `PublicMenuResult` seguro. */
export function normalizePublicMenu(raw: unknown): PublicMenuResult {
  if (!isRecord(raw)) return { status: "not_found" };

  if (raw.status === "redirect") {
    const redirectSlug = nonEmptyString(raw.redirect_slug);
    return redirectSlug ? { status: "redirect", redirectSlug: redirectSlug.toLowerCase() } : { status: "not_found" };
  }

  // Carta oculta desde Ajustes (plan §6.5): la web pinta «Carta no disponible».
  if (raw.status === "unpublished") {
    const business = normalizeUnpublishedBusiness(raw.business);
    return business ? { status: "unpublished", business } : { status: "not_found" };
  }

  if (raw.status !== "ok") return { status: "not_found" };

  const business = normalizeBusiness(raw.business);
  if (!business) return { status: "not_found" };

  const categories = Array.isArray(raw.categories)
    ? raw.categories.map(normalizeCategory).filter((c): c is PublicMenuCategory => c !== null)
    : [];

  return { status: "ok", menu: { business, categories: byPosition(categories) } };
}

/** Catálogo de alérgenos de la API → ordenado por `position` (orden oficial UE). */
export function normalizeAllergenCatalog(rows: unknown): AllergenCatalogEntry[] {
  if (!Array.isArray(rows)) return [];
  const entries: AllergenCatalogEntry[] = [];
  for (const row of rows) {
    if (!isRecord(row)) continue;
    const code = nonEmptyString(row.code);
    if (!code) continue;
    const texts: Partial<Record<AppLanguage, string>> = {};
    if (isRecord(row.texts)) {
      for (const lang of APP_LANGUAGES) {
        const text = nonEmptyString(row.texts[lang]);
        if (text) texts[lang] = text;
      }
    }
    entries.push({ code, position: toPosition(row.position), texts });
  }
  return byPosition(entries);
}
