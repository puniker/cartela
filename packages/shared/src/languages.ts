/**
 * Idiomas de la carta en el orden canónico (el del antiguo enum `app_language`):
 * es, eu, ca, gl, en, fr, de, it. El castellano es el idioma base y siempre está activo.
 */
export const APP_LANGUAGES = ["es", "eu", "ca", "gl", "en", "fr", "de", "it"] as const;

export type AppLanguage = (typeof APP_LANGUAGES)[number];

export const BASE_LANGUAGE = "es" as const satisfies AppLanguage;

/** Idiomas activos de un negocio nuevo. */
export const DEFAULT_ENABLED_LANGUAGES: readonly AppLanguage[] = ["es", "en"];

export function isAppLanguage(value: unknown): value is AppLanguage {
  return typeof value === "string" && (APP_LANGUAGES as readonly string[]).includes(value);
}

/** Quita duplicados y ordena según el orden canónico. */
export function normalizeEnabledLanguages(values: readonly AppLanguage[]): AppLanguage[] {
  const set = new Set<AppLanguage>(values);
  return APP_LANGUAGES.filter((code) => set.has(code));
}

export type LanguageSettingsProblem = "base_language_required" | "default_not_enabled";

/**
 * Reglas de `enabled_languages` + `default_language` (antiguos CHECK de `businesses`):
 * `es` siempre activo y el idioma por defecto debe estar entre los activos.
 * La API responde `invalid_languages` en ambos casos.
 */
export function getLanguageSettingsProblem(
  enabledLanguages: readonly AppLanguage[],
  defaultLanguage: AppLanguage,
): LanguageSettingsProblem | null {
  if (!enabledLanguages.includes(BASE_LANGUAGE)) return "base_language_required";
  if (!enabledLanguages.includes(defaultLanguage)) return "default_not_enabled";
  return null;
}
