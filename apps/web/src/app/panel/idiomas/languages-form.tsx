"use client";

import { BASE_LANGUAGE, type AppLanguage } from "@cartela/shared/languages";
import Link from "next/link";
import { useState, type ReactNode } from "react";

import { SelectField } from "@/components/forms/fields";
import { SettingsSection } from "@/components/settings/settings-section";
import { useSettingsSave } from "@/components/settings/use-settings-save";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import type { BusinessSummary } from "@/lib/auth/session";
import { LANGUAGES, type LanguageInfo } from "@/lib/i18n/languages";
import type { LanguageCoverage, TranslationCoverage } from "@/lib/languages/coverage";
import { normalizeLanguages } from "@/lib/settings/validation";

/** Nombre del idioma en su propio idioma; el base se presenta como «Castellano». */
function ownName(lang: LanguageInfo): string {
  return lang.code === BASE_LANGUAGE ? lang.spanishName : lang.nativeName;
}

function CoverageSummary({ id, coverage }: { id: string; coverage: LanguageCoverage }) {
  const { dishes, categories, complete } = coverage;
  const empty = dishes.total === 0 && categories.total === 0;
  return (
    <div id={id} className="flex flex-wrap items-center gap-x-2 gap-y-1">
      {empty ? (
        <span className="text-sm text-muted-foreground">Aún no hay categorías ni platos en la carta.</span>
      ) : (
        <>
          <span className="text-sm text-muted-foreground">
            {dishes.translated} de {dishes.total} platos · {categories.translated} de {categories.total} categorías
            traducidos
          </span>
          {complete ? (
            <Badge variant="success">Completo</Badge>
          ) : (
            <Badge variant="warning">Faltan traducciones</Badge>
          )}
        </>
      )}
    </div>
  );
}

/**
 * Idiomas activos de la carta (el castellano siempre) e idioma por defecto. Guarda con la
 * misma server action que el resto de ajustes (`updateBusinessSettingsAction`, que revalida la carta).
 */
export function LanguagesForm({
  business,
  coverage,
  flags,
}: {
  business: BusinessSummary;
  coverage: TranslationCoverage;
  flags: Record<AppLanguage, ReactNode>;
}) {
  const [enabled, setEnabled] = useState<AppLanguage[]>(
    normalizeLanguages([BASE_LANGUAGE, ...business.enabled_languages]) ?? [BASE_LANGUAGE],
  );
  const [defaultLanguage, setDefaultLanguage] = useState<AppLanguage>(
    business.enabled_languages.includes(business.default_language) ? business.default_language : BASE_LANGUAGE,
  );
  const { pending, state, save, fieldErrors } = useSettingsSave(business.id);

  function toggle(code: AppLanguage, checked: boolean) {
    if (code === BASE_LANGUAGE) return;
    const next = normalizeLanguages(checked ? [...enabled, code] : enabled.filter((c) => c !== code)) ?? enabled;
    setEnabled(next);
    // Si se desactiva el idioma por defecto, pasa a castellano (siempre activo).
    if (!next.includes(defaultLanguage)) setDefaultLanguage(BASE_LANGUAGE);
  }

  return (
    <SettingsSection
      id="idiomas-carta"
      title="Idiomas de la carta"
      description="Los idiomas activos aparecen en la carta. Si falta una traducción, se muestra el texto en castellano."
      state={state}
      footer={
        <Button
          disabled={pending}
          aria-busy={pending || undefined}
          onClick={() =>
            save(
              { enabled_languages: enabled, default_language: defaultLanguage },
              { successMessage: "Idiomas guardados." },
            )
          }
        >
          {pending ? <Spinner aria-hidden="true" role={undefined} aria-label={undefined} /> : null}
          {pending ? "Guardando…" : "Guardar"}
        </Button>
      }
    >
      <fieldset aria-describedby={fieldErrors.enabled_languages ? "idiomas-error" : undefined} className="min-w-0">
        <legend className="mb-3 text-sm font-medium">Idiomas activos</legend>
        <ul className="divide-y rounded-lg border">
          {LANGUAGES.map((lang) => {
            const isBase = lang.code === BASE_LANGUAGE;
            const active = enabled.includes(lang.code);
            const switchId = `idioma-${lang.code}`;
            const langCoverage = coverage[lang.code];
            const coverageId = `${switchId}-cobertura`;
            const showCoverage = active && !isBase && langCoverage;
            return (
              <li key={lang.code} className="flex min-h-11 items-center gap-3 px-4 py-3">
                <span className="flex shrink-0 items-center">{flags[lang.code]}</span>
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <label htmlFor={switchId} lang={lang.code} className="cursor-pointer text-sm font-medium">
                      {ownName(lang)}
                    </label>
                    {isBase ? <Badge variant="secondary">Idioma principal</Badge> : null}
                  </div>
                  {showCoverage ? <CoverageSummary id={coverageId} coverage={langCoverage} /> : null}
                </div>
                <Switch
                  id={switchId}
                  name={switchId}
                  checked={active}
                  disabled={isBase || pending}
                  aria-describedby={showCoverage ? coverageId : undefined}
                  onCheckedChange={(checked) => toggle(lang.code, checked)}
                />
              </li>
            );
          })}
        </ul>
        {fieldErrors.enabled_languages ? (
          <p id="idiomas-error" className="mt-2 text-sm font-medium text-destructive">
            {fieldErrors.enabled_languages}
          </p>
        ) : null}
        <p className="mt-3 text-sm text-muted-foreground">
          Las traducciones se editan en cada plato y categoría de la{" "}
          <Link
            href="/panel/carta"
            className="rounded-sm font-medium text-foreground underline underline-offset-4 outline-none hover:text-primary focus-visible:ring-[3px] focus-visible:ring-ring"
          >
            Carta
          </Link>
          . Desactivar un idioma no borra sus traducciones.
        </p>
      </fieldset>

      <Separator />

      <SelectField
        name="default_language"
        id="idiomas-defecto"
        label="Idioma por defecto"
        hint="Se usa cuando el navegador del cliente no está en ninguno de los idiomas activos."
        value={defaultLanguage}
        onChange={(e) => setDefaultLanguage(e.target.value as AppLanguage)}
        error={fieldErrors.default_language}
        disabled={pending}
        containerClassName="sm:max-w-xs"
      >
        {LANGUAGES.filter((lang) => enabled.includes(lang.code)).map((lang) => (
          <option key={lang.code} value={lang.code}>
            {lang.spanishName}
          </option>
        ))}
      </SelectField>
    </SettingsSection>
  );
}
