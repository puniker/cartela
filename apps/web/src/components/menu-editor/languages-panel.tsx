"use client";

import { APP_LANGUAGES, BASE_LANGUAGE, type AppLanguage } from "@cartela/shared/languages";
import { ChevronRightIcon, LanguagesIcon, LockIcon, ShieldCheckIcon } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { SelectField } from "@/components/forms/fields";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { getLanguageInfo } from "@/lib/i18n/languages";
import {
  initialPendingLanguage,
  languageStatusText,
  pendingCountText,
  progressText,
  toggleLanguage,
  untranslatedDishesText,
  type LanguageSettings,
} from "@/lib/menu-editor/languages";
import { SAVE_FAILED } from "@/lib/menu-editor/messages";
import { progressPercent } from "@/lib/menu-editor/progress";
import { dishHref } from "@/lib/menu-editor/routes";
import { updateBusinessSettingsAction } from "@/lib/settings/actions";
import { cn } from "@/lib/utils";

import { chipClasses, chipCountClasses } from "./filter-chips";
import { LanguageCode, ProgressBar } from "./translation-progress";
import { showError } from "./use-menu-state";

/** Plato pendiente de traducir (ya con los textos que pinta la lista). */
export type PendingDish = { id: string; name: string; category: string };

export type LanguageProgressRow = { lang: AppLanguage; translated: number; total: number; pending: PendingDish[] };

const PENDING_PREVIEW = 4;

/**
 * Carta · Idiomas (diseños WdToP y Z4K8BZ, spec rediseno-v4 D10): los 8 idiomas con su progreso
 * e interruptor (el castellano, «Siempre activo»), «Mostrar la carta en» (`default_language`),
 * «Pendientes en <idioma>» con «Traducir» (abre el plato en ese idioma) y el aviso de los
 * alérgenos. Cada cambio se guarda al momento con la acción de ajustes (revalida la carta).
 * Desactivar un idioma no borra sus traducciones. Sin permiso `business:update`, solo lectura.
 */
export function LanguagesPanel({
  businessId,
  initial,
  progress,
  canEdit,
  requestedLanguage,
}: {
  businessId: string;
  initial: LanguageSettings;
  /** Progreso de los 8 idiomas (en orden canónico). */
  progress: LanguageProgressRow[];
  canEdit: boolean;
  /** Idioma de la lista de pendientes al entrar (`?idioma=`). */
  requestedLanguage?: AppLanguage | null;
}) {
  const [settings, setSettings] = useState<LanguageSettings>(initial);
  const [pending, setPending] = useState(false);
  const [chosen, setChosen] = useState<AppLanguage | null>(requestedLanguage ?? null);
  const [expanded, setExpanded] = useState(false);
  const pendingTitleRef = useRef<HTMLHeadingElement>(null);

  const byLang = new Map(progress.map((p) => [p.lang, p]));
  const pendingLang = initialPendingLanguage(progress, settings.enabled, chosen);
  const pendingRow = pendingLang ? byLang.get(pendingLang) : undefined;
  const withPending = progress.filter(
    (p) => p.lang !== BASE_LANGUAGE && settings.enabled.includes(p.lang) && p.pending.length > 0,
  );
  const activeCount = settings.enabled.length;
  const disabled = !canEdit || pending;

  async function save(next: LanguageSettings, message: string) {
    const previous = settings;
    setSettings(next);
    setPending(true);
    try {
      const result = await updateBusinessSettingsAction(businessId, {
        enabled_languages: next.enabled,
        default_language: next.defaultLanguage,
      });
      if (!result.ok) {
        setSettings(previous);
        showError(result.error);
        return;
      }
      toast.success(message);
    } catch {
      setSettings(previous);
      showError(SAVE_FAILED);
    } finally {
      setPending(false);
    }
  }

  function toggle(lang: AppLanguage, on: boolean) {
    const name = getLanguageInfo(lang).nativeName;
    const next = toggleLanguage(settings, lang, on);
    void save(
      next,
      on ? `${name} activado: ya sale en la carta.` : `${name} desactivado. Lo que habías traducido se guarda.`,
    );
  }

  function changeDefault(value: AppLanguage) {
    void save(
      { ...settings, defaultLanguage: value },
      `Hecho: a quien tenga el móvil en otro idioma le saldrá en ${getLanguageInfo(value).nativeName}.`,
    );
  }

  const defaultOptions = settings.enabled.map((lang) => (
    <option key={lang} value={lang} lang={lang}>
      {languageLabel(lang)}
    </option>
  ));

  function choosePending(lang: AppLanguage) {
    setChosen(lang);
    setExpanded(false);
    requestAnimationFrame(() => pendingTitleRef.current?.focus());
  }

  return (
    <div className="flex flex-col gap-4 md:gap-6">
      <p className="text-[15px] text-muted-foreground md:hidden">
        Elige en qué idiomas se lee tu carta. Desactivar uno no borra lo traducido.
      </p>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 md:gap-6 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_400px]">
        <section
          aria-labelledby="idiomas-titulo"
          className="flex min-w-0 flex-col gap-2 rounded-lg border bg-card max-md:overflow-hidden max-md:rounded-[16px] md:p-6"
        >
          <div className="flex flex-col gap-1 max-md:sr-only">
            <h2 id="idiomas-titulo" className="font-display text-[22px] leading-tight font-bold">
              Idiomas de la carta
            </h2>
            <p className="text-sm text-muted-foreground">{activeCount} de 8 activos</p>
          </div>
          {canEdit ? null : (
            <p className="px-4 pt-3 text-sm text-muted-foreground md:px-0">
              Solo quien administra el local puede activar o desactivar idiomas. Tú puedes traducir los platos.
            </p>
          )}
          <ul className="divide-y">
            {APP_LANGUAGES.map((lang) => {
              const info = getLanguageInfo(lang);
              const row = byLang.get(lang)!;
              const active = settings.enabled.includes(lang);
              const isBase = lang === BASE_LANGUAGE;
              const switchId = `idioma-${lang}`;
              const statusId = `${switchId}-estado`;
              const missing = row.pending.length;
              return (
                <li key={lang} className="flex min-h-14 items-center gap-3 px-3.5 py-1.5 md:min-h-[78px] md:gap-4 md:px-0 md:py-2.5">
                  <LanguageCode lang={lang} active={active} />
                  <div className="flex w-28 min-w-0 flex-col max-md:flex-1 lg:w-36">
                    <label
                      htmlFor={isBase ? undefined : switchId}
                      lang={lang}
                      className={cn(
                        "truncate text-[15px] font-bold md:text-base",
                        !active && "text-muted-foreground",
                        !isBase && "cursor-pointer",
                      )}
                    >
                      {isBase ? "Castellano" : info.nativeName}
                    </label>
                    <span className="truncate text-[13px] text-muted-foreground max-md:hidden">
                      {isBase ? "Idioma base" : info.spanishName}
                    </span>
                    {/* Móvil: estado corto. */}
                    <span
                      className={cn(
                        "text-xs font-bold md:hidden",
                        isBase || !active ? "font-normal text-muted-foreground" : missing === 0 ? "text-success" : "text-warning-foreground",
                      )}
                    >
                      {isBase ? "Idioma base" : languageStatusText(missing, active)}
                    </span>
                  </div>

                  {isBase ? (
                    <p className="flex-1 text-sm text-muted-foreground max-md:hidden">Es el idioma en el que escribes la carta</p>
                  ) : (
                    <div className="flex min-w-0 flex-1 items-center gap-4 max-md:hidden">
                      <div className="flex w-full max-w-45 min-w-0 flex-col gap-1.5">
                        <ProgressBar percent={active ? progressPercent(row) : 0} className={cn(!active && "opacity-60")} />
                        <span
                          id={statusId}
                          className={cn(
                            "text-[13px]",
                            active && missing === 0 && row.total > 0 ? "font-bold text-success" : "text-muted-foreground",
                          )}
                        >
                          {progressText(row)}
                        </span>
                      </div>
                      {active && missing > 0 ? (
                        <Button
                          type="button"
                          variant="link"
                          className="h-11 px-0 text-base"
                          aria-label={`${pendingCountText(missing)} en ${info.nativeName}: ver la lista`}
                          onClick={() => choosePending(lang)}
                        >
                          {pendingCountText(missing)}
                        </Button>
                      ) : null}
                    </div>
                  )}

                  {isBase ? (
                    <>
                      <span className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full bg-primary-soft px-2.5 text-[13px] font-bold text-on-primary-soft max-md:hidden">
                        <LockIcon aria-hidden="true" className="size-3.5" />
                        Siempre activo
                      </span>
                      <span className="flex size-11 items-center justify-center md:hidden">
                        <LockIcon aria-hidden="true" className="size-5 text-muted-foreground" />
                        <span className="sr-only">Siempre activo</span>
                      </span>
                    </>
                  ) : (
                    <Switch
                      id={switchId}
                      checked={active}
                      disabled={disabled}
                      aria-describedby={statusId}
                      onCheckedChange={(on) => toggle(lang, on)}
                    />
                  )}
                </li>
              );
            })}
          </ul>
        </section>

        <div className="flex min-w-0 flex-col gap-4 md:gap-6">
          {/* Móvil (diseño Z4K8BZ): fila compacta «Móvil en otro idioma · Mostrar en …». Toda la fila
              es el `<select>` nativo (transparente encima): abre el selector del sistema. */}
          <div
            className={cn(
              "relative flex min-h-14 items-center gap-2.5 rounded-[16px] border bg-card px-3.5 py-3 md:hidden",
              "focus-within:ring-[3px] focus-within:ring-ring focus-within:ring-offset-2",
            )}
          >
            <div aria-hidden="true" className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="text-[13px] text-muted-foreground">Móvil en otro idioma</span>
              <span className="truncate text-[15px] font-bold">
                Mostrar en <span lang={settings.defaultLanguage}>{languageLabel(settings.defaultLanguage)}</span>
              </span>
            </div>
            <ChevronRightIcon aria-hidden="true" className="size-[18px] shrink-0 text-muted-foreground" />
            <select
              id="idioma-defecto-movil"
              name="default_language_movil"
              aria-label="Si el móvil del cliente está en otro idioma, mostrar la carta en"
              aria-describedby="idioma-defecto-movil-ayuda"
              value={settings.defaultLanguage}
              disabled={disabled}
              onChange={(e) => changeDefault(e.target.value as AppLanguage)}
              className="absolute inset-0 size-full cursor-pointer appearance-none opacity-0 disabled:cursor-not-allowed"
            >
              {defaultOptions}
            </select>
            <span id="idioma-defecto-movil-ayuda" className="sr-only">
              Si un plato no está traducido, se ve en castellano.
            </span>
          </div>

          <section
            aria-labelledby="idioma-defecto-titulo"
            className="flex flex-col gap-4 rounded-lg border bg-card p-5 max-md:hidden md:p-6"
          >
            <div className="flex flex-col gap-1">
              <h2 id="idioma-defecto-titulo" className="font-display text-lg leading-tight font-bold md:text-[22px]">
                Si el móvil del cliente está en otro idioma
              </h2>
              <p className="text-sm text-muted-foreground">Por ejemplo, un cliente con el móvil en japonés.</p>
            </div>
            <SelectField
              id="idioma-defecto"
              name="default_language"
              label="Mostrar la carta en"
              hint="Si un plato no está traducido, se ve en castellano."
              value={settings.defaultLanguage}
              disabled={disabled}
              onChange={(e) => changeDefault(e.target.value as AppLanguage)}
            >
              {defaultOptions}
            </SelectField>
          </section>

          <section aria-labelledby="pendientes-titulo" className="flex flex-col gap-4 rounded-lg border bg-card p-5 md:p-6">
            {pendingRow && pendingLang ? (
              <>
                <div className="flex flex-col gap-1">
                  <h2
                    id="pendientes-titulo"
                    ref={pendingTitleRef}
                    tabIndex={-1}
                    className="font-display text-lg leading-tight font-bold outline-none md:text-[22px]"
                  >
                    Pendientes en <span lang={pendingLang}>{getLanguageInfo(pendingLang).nativeName}</span>
                  </h2>
                  <p className="text-sm text-muted-foreground">{untranslatedDishesText(pendingRow.pending.length)}</p>
                </div>
                {withPending.length > 1 ? (
                  <div role="group" aria-label="Idioma de la lista" className="flex flex-wrap gap-2">
                    {withPending.map((p) => (
                      <button
                        key={p.lang}
                        type="button"
                        aria-pressed={p.lang === pendingLang}
                        onClick={() => {
                          setChosen(p.lang);
                          setExpanded(false);
                        }}
                        className={chipClasses(p.lang === pendingLang)}
                      >
                        <span className="uppercase">{p.lang}</span>
                        <span className={chipCountClasses(p.lang === pendingLang)}>
                          {p.pending.length}
                          <span className="sr-only"> pendientes</span>
                        </span>
                      </button>
                    ))}
                  </div>
                ) : null}
                <ul className="flex flex-col gap-3">
                  {(expanded ? pendingRow.pending : pendingRow.pending.slice(0, PENDING_PREVIEW)).map((dish) => (
                    <li key={dish.id} className="flex items-center gap-3">
                      <div className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate text-[15px] font-bold">{dish.name}</span>
                        <span className="truncate text-[13px] text-muted-foreground">{dish.category}</span>
                      </div>
                      <Button asChild variant="secondary" className="shrink-0 px-4">
                        <Link href={dishHref(dish.id, pendingLang)}>
                          <LanguagesIcon aria-hidden="true" />
                          Traducir<span className="sr-only"> {dish.name}</span>
                        </Link>
                      </Button>
                    </li>
                  ))}
                </ul>
                {pendingRow.pending.length > PENDING_PREVIEW ? (
                  <Button
                    type="button"
                    variant="link"
                    className="h-11 self-start px-0"
                    aria-expanded={expanded}
                    onClick={() => setExpanded((v) => !v)}
                  >
                    {expanded ? "Ver menos" : `y ${pendingRow.pending.length - PENDING_PREVIEW} más`}
                  </Button>
                ) : null}
              </>
            ) : (
              <div className="flex flex-col gap-1">
                <h2 id="pendientes-titulo" className="font-display text-lg leading-tight font-bold md:text-[22px]">
                  {activeCount > 1 ? "Todo traducido" : "Nada que traducir"}
                </h2>
                <p className="text-sm text-muted-foreground">
                  {activeCount > 1
                    ? "Todos los platos tienen su traducción en los idiomas activos."
                    : "Activa otro idioma y aquí verás los platos que faltan por traducir."}
                </p>
              </div>
            )}
          </section>

          <p className="flex items-start gap-3 rounded-md bg-warning-soft p-4 text-sm text-warning-foreground">
            <ShieldCheckIcon aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
            Los 14 alérgenos ya están traducidos a los 8 idiomas. No tienes que hacer nada.
          </p>
        </div>
      </div>
    </div>
  );
}

/** Nombre del idioma en su lengua («English»); el castellano, «Castellano». */
function languageLabel(lang: AppLanguage): string {
  return lang === BASE_LANGUAGE ? "Castellano" : getLanguageInfo(lang).nativeName;
}
