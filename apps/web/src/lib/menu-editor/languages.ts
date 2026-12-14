import {
  APP_LANGUAGES,
  BASE_LANGUAGE,
  normalizeEnabledLanguages,
  type AppLanguage,
} from "@cartela/shared/languages";

import type { LanguageProgress } from "./progress";

/*
 * Carta · Idiomas (spec rediseno-v4 D10): activar y desactivar idiomas y textos de progreso.
 * Desactivar un idioma no borra sus traducciones (solo deja de salir en la carta).
 */

export type LanguageSettings = { enabled: AppLanguage[]; defaultLanguage: AppLanguage };

/**
 * Activa o desactiva `lang`. El castellano no se puede desactivar. Si se desactiva el idioma en
 * el que se muestra la carta por defecto, pasa a castellano (siempre activo).
 */
export function toggleLanguage(settings: LanguageSettings, lang: AppLanguage, on: boolean): LanguageSettings {
  if (lang === BASE_LANGUAGE) return settings;
  const set = new Set<AppLanguage>([BASE_LANGUAGE, ...settings.enabled]);
  if (on) set.add(lang);
  else set.delete(lang);
  const enabled = normalizeEnabledLanguages([...set]);
  const defaultLanguage = enabled.includes(settings.defaultLanguage) ? settings.defaultLanguage : BASE_LANGUAGE;
  return { enabled, defaultLanguage };
}

/** Idiomas activos en orden canónico y siempre con el castellano. */
export function enabledLanguages(enabled: readonly AppLanguage[]): AppLanguage[] {
  const set = new Set<AppLanguage>([BASE_LANGUAGE, ...enabled]);
  return APP_LANGUAGES.filter((lang) => set.has(lang));
}

/** Texto bajo la barra: «32 de 32 platos · completo» o «26 de 32 platos traducidos». */
export function progressText(progress: Pick<LanguageProgress<unknown>, "translated" | "total">): string {
  const { translated, total } = progress;
  const dishes = total === 1 ? "plato" : "platos";
  if (total > 0 && translated === total) return `${translated} de ${total} ${dishes} · completo`;
  return `${translated} de ${total} ${dishes} traducidos`;
}

/** Estado corto de la fila en móvil: «Completo», «Faltan 6», «Falta 1» o «Desactivado». */
export function languageStatusText(pending: number, active: boolean): string {
  if (!active) return "Desactivado";
  if (pending === 0) return "Completo";
  return pending === 1 ? "Falta 1" : `Faltan ${pending}`;
}

/** Enlace «6 pendientes» / «1 pendiente». */
export function pendingCountText(pending: number): string {
  return pending === 1 ? "1 pendiente" : `${pending} pendientes`;
}

/** «6 platos sin traducir» / «1 plato sin traducir». */
export function untranslatedDishesText(pending: number): string {
  return pending === 1 ? "1 plato sin traducir" : `${pending} platos sin traducir`;
}

/**
 * Idioma cuya lista de pendientes se enseña al abrir la pestaña: el elegido si está activo y
 * tiene pendientes; si no, el primer idioma activo con pendientes; `null` si no falta nada.
 */
export function initialPendingLanguage(
  progress: readonly Pick<LanguageProgress<unknown>, "lang" | "pending">[],
  enabled: readonly AppLanguage[],
  requested?: AppLanguage | null,
): AppLanguage | null {
  const candidates = progress.filter((p) => p.lang !== BASE_LANGUAGE && enabled.includes(p.lang) && p.pending.length > 0);
  if (requested && candidates.some((p) => p.lang === requested)) return requested;
  return candidates[0]?.lang ?? null;
}
