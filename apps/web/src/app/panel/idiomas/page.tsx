import { APP_LANGUAGES, type AppLanguage } from "@cartela/shared/languages";
import type { Metadata } from "next";
import type { ReactNode } from "react";

import { LanguageFlag } from "@/components/flags";
import { requireAdmin } from "@/lib/auth/session";
import { computeTranslationCoverage } from "@/lib/languages/coverage";
import { getBusinessMenu } from "@/lib/menu/queries";

import { LanguagesForm } from "./languages-form";

export const metadata: Metadata = { title: "Idiomas", robots: { index: false } };

export const instant = false;

/**
 * Idiomas activos de la carta e idioma por defecto, con la cobertura de traducción.
 * Solo el administrador: el personal vuelve a `/panel` (igual que Ajustes).
 */
export default async function LanguagesPage() {
  const { business } = await requireAdmin("/panel/idiomas");

  // Carta completa con la sesión del usuario (la API limita al negocio); solo se usan las traducciones.
  const { categories, dishes } = await getBusinessMenu(business.id);

  // Cobertura de todos los idiomas: así se ve al momento al activar uno nuevo.
  const coverage = computeTranslationCoverage({ categories, dishes }, APP_LANGUAGES);
  const flags = Object.fromEntries(
    APP_LANGUAGES.map((code) => [code, <LanguageFlag key={code} code={code} className="h-5 w-7.5" />]),
  ) as Record<AppLanguage, ReactNode>;

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Idiomas</h1>
        <p className="text-sm text-muted-foreground">
          Elige en qué idiomas se puede leer tu carta y revisa cuántos platos y categorías tienen la traducción completa.
        </p>
      </div>
      {/* `key` por negocio: al cambiar de local se reinicia el estado del formulario. */}
      <LanguagesForm key={`idiomas-${business.id}`} business={business} coverage={coverage} flags={flags} />
    </div>
  );
}
