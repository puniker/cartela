"use client";

import type { AppLanguage } from "@cartela/shared/languages";
import { useMemo, useRef, useState, useSyncExternalStore, useTransition, type ReactNode } from "react";
import { toast } from "sonner";

import { StatusAlert } from "@/components/common/status-alert";
import { AutoColorSelect, BrandColorPicker } from "@/components/settings/color-picker";
import { TemplatePicker } from "@/components/settings/template-picker";
import { getLogoUrl } from "@/lib/api/files";
import type { BusinessSummary } from "@/lib/auth/session";
import {
  changeSummary,
  comingSoonBarText,
  designPatch,
  designValuesFrom,
  previewSummary,
  TEMPLATE_NAMES,
  type DesignValues,
} from "@/lib/design/draft";
import type { DesignPreviewDraft } from "@/lib/design/preview-protocol";
import { NETWORK_ERROR } from "@/lib/errors";
import { menuPath } from "@/lib/public-menu/routing";
import { getMenuTemplateGround, isMenuTemplateId, resolveMenuTemplate } from "@/lib/public-menu/template";
import { getColorPreview } from "@/lib/settings/appearance";
import { updateBusinessSettingsAction } from "@/lib/settings/actions";
import { templateNameOf } from "@/lib/settings/template-picker";
import {
  BACKGROUND_SWATCHES,
  COLOR_SWATCHES,
  type SettingsColumn,
  type TemplateOption,
} from "@/lib/settings/validation";

import { DesignPreview } from "./design-preview";
import { DesignSaveBar } from "./design-save-bar";
import { FontPicker } from "./font-picker";

type FieldErrors = Partial<Record<SettingsColumn, string>>;

const NOTICES = {
  primary: "Hemos ajustado un poco el tono en los textos para que se lean bien en el móvil.",
  accent: "Hemos ajustado un poco el tono del acento para que se lea bien sobre el fondo.",
  background: "Hemos aclarado u oscurecido un poco el fondo para que el texto se lea bien.",
  backgroundToned: "Esta plantilla es oscura: usamos una versión oscura de este color.",
} as const;

/** `lg` de Tailwind: la columna lateral de la vista previa está visible. */
const DESKTOP_QUERY = "(min-width: 64rem)";

function subscribeDesktop(onChange: () => void) {
  const mql = window.matchMedia(DESKTOP_QUERY);
  mql.addEventListener("change", onChange);
  return () => mql.removeEventListener("change", onChange);
}

/** `true` desde `lg`. En el servidor y al hidratar, `false`: el iframe lateral se crea después. */
function useIsDesktop(): boolean {
  return useSyncExternalStore(
    subscribeDesktop,
    () => window.matchMedia(DESKTOP_QUERY).matches,
    () => false,
  );
}

/**
 * Editor de «Diseño de la carta» (Pencil S1V8xA y o5u4c; spec rediseno-v4 D5–D7): la página es
 * un borrador (plantilla, color del local, acento, fondo y letra de los títulos) con vista previa
 * en vivo y una barra «Publicar diseño». Publicar = `PATCH` con lo cambiado (server action, que
 * revalida la carta pública). El logo se cambia en Ajustes del local.
 *
 * Las plantillas «Próximamente» se pueden mirar (`viewing`): la vista previa muestra un aviso y la
 * barra ofrece volver; el borrador no cambia.
 */
export function DesignEditor({
  business,
  templates,
}: {
  business: BusinessSummary;
  /** Catálogo de plantillas o `null` si no se ha podido cargar. */
  templates: TemplateOption[] | null;
}) {
  const includeTemplate = templates !== null;
  const [saved, setSaved] = useState<DesignValues>(() => designValuesFrom(business));
  const [draft, setDraft] = useState<DesignValues>(saved);
  const [viewing, setViewing] = useState<string | null>(null);
  const [lang, setLang] = useState<AppLanguage>(business.default_language);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [generalError, setGeneralError] = useState<string | null>(null);
  // Cambia al descartar: vuelve a montar los bloques (limpia textos a medias y errores locales).
  const [resetKey, setResetKey] = useState(0);
  const [pending, startTransition] = useTransition();
  const statusRef = useRef<HTMLParagraphElement>(null);
  const galleryRef = useRef<HTMLDivElement>(null);
  // Solo una vista previa con iframe a la vez: la lateral en `lg`; en móvil, la de la hoja (al abrirla).
  const isDesktop = useIsDesktop();

  // Plantilla con la que se pinta la vista previa: la del borrador si la web la sabe pintar.
  const template = includeTemplate && isMenuTemplateId(draft.template) ? draft.template : resolveMenuTemplate(saved.template);
  const nameOf = (id: string) =>
    templates?.some((t) => t.id === id) ? templateNameOf(templates, id) : isMenuTemplateId(id) ? TEMPLATE_NAMES[id] : id;
  const templateName = nameOf(template);
  const draftName = nameOf(draft.template);
  const savedName = nameOf(saved.template);
  const viewingName = viewing ? nameOf(viewing) : null;

  const colorPreview = useMemo(
    () => getColorPreview(draft.primary, template, { accent: draft.accent, background: draft.background }),
    [draft.primary, draft.accent, draft.background, template],
  );
  const ground = getMenuTemplateGround(template);
  const logoUrl = getLogoUrl(business.logo_path);
  const summary = changeSummary(draft, saved, { includeTemplate });

  function update(values: Partial<DesignValues>) {
    setDraft((current) => ({ ...current, ...values }));
  }

  function fail(message: string, errors: FieldErrors = {}) {
    setGeneralError(message);
    setFieldErrors(errors);
    toast.error(message);
  }

  function discard() {
    setDraft(saved);
    setFieldErrors({});
    setGeneralError(null);
    setResetKey((k) => k + 1);
    // «Descartar» desaparece: el foco va al estado de la barra.
    statusRef.current?.focus();
  }

  function stopViewing() {
    setViewing(null);
    // «Volver a…» desaparece: el foco va a la plantilla del borrador.
    galleryRef.current?.querySelector<HTMLInputElement>('input[name="plantilla"]:checked')?.focus();
  }

  function save() {
    const patch = designPatch(draft, saved, { includeTemplate });
    if (Object.keys(patch).length === 0) return;
    setGeneralError(null);
    setFieldErrors({});

    startTransition(async () => {
      try {
        const result = await updateBusinessSettingsAction(business.id, patch);
        if (!result.ok) {
          fail(result.error, result.fieldErrors ?? {});
          return;
        }
        // Lo guardado pasa a ser el borrador, con los valores normalizados por la API.
        const next = designValuesFrom(result.data.business);
        setSaved(next);
        setDraft(next);
        toast.success("Diseño publicado. Tus clientes ya lo ven.");
        // «Publicar diseño» queda desactivado: el foco va al estado de la barra.
        statusRef.current?.focus();
      } catch {
        fail(NETWORK_ERROR);
      }
    });
  }

  // Lo único que sale hacia la vista previa (iframe): el diseño del borrador.
  const previewDraft = useMemo<DesignPreviewDraft>(
    () => ({
      template,
      primary: draft.primary,
      accent: draft.accent,
      background: draft.background,
      font: draft.font,
      logoUrl,
    }),
    [template, draft.primary, draft.accent, draft.background, draft.font, logoUrl],
  );
  const previewProps = {
    draft: previewDraft,
    summary: previewSummary({
      templateName,
      primary: draft.primary,
      accent: draft.accent,
      background: draft.background,
      font: draft.font,
      hasLogo: logoUrl !== null,
    }),
    menuUrl: menuPath(business.slug, lang),
    languages: business.enabled_languages,
    lang,
    onLangChange: setLang,
    comingSoonName: viewingName,
  };

  return (
    <div className="flex flex-col">
      <div className="grid items-start gap-7 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_minmax(22rem,460px)]">
        <fieldset key={resetKey} disabled={pending} className="m-0 flex min-w-0 flex-col gap-5 border-0 p-0">
          <legend className="sr-only">Diseño de la carta</legend>

          <DesignCard id="diseno-plantilla" title="Plantilla" description="Cada una tiene su forma. Tu carta y tus platos no cambian.">
            <div ref={galleryRef}>
              {templates ? (
                <TemplatePicker
                  templates={templates}
                  value={draft.template}
                  savedId={saved.template}
                  viewing={viewing}
                  onChange={(id) => {
                    setViewing(null);
                    update({ template: id });
                  }}
                  onView={(id) => setViewing((current) => (current === id ? null : id))}
                  colors={{ primary: draft.primary, accent: draft.accent, background: draft.background }}
                  font={draft.font}
                  businessName={business.name}
                  logoUrl={logoUrl}
                  error={fieldErrors.template_id}
                />
              ) : (
                <StatusAlert tone="error">
                  No hemos podido cargar las plantillas. Recarga la página para cambiar de plantilla; el color y la letra sí
                  se pueden publicar.
                </StatusAlert>
              )}
            </div>
          </DesignCard>

          <DesignCard
            id="diseno-color"
            title="Color del local"
            description="Se usa en títulos, botones y detalles. Lo ajustamos para que siempre se lea bien."
          >
            <BrandColorPicker
              idPrefix="diseno-color"
              labelledBy="diseno-color-titulo"
              describedBy="diseno-color-descripcion"
              swatches={COLOR_SWATCHES}
              value={draft.primary}
              onChange={(hex) => update({ primary: hex })}
              error={fieldErrors.primary_color}
              notice={colorPreview.primaryAdjusted ? NOTICES.primary : null}
            />
            <div className="grid gap-4 sm:grid-cols-2 sm:gap-3">
              <AutoColorSelect
                idPrefix="diseno-acento"
                label="Color de acento"
                help="Automático: sale del color del local."
                swatches={COLOR_SWATCHES}
                value={draft.accent}
                autoColor={draft.primary}
                onChange={(hex) => update({ accent: hex })}
                error={fieldErrors.accent_color}
                notice={colorPreview.accentAdjusted ? NOTICES.accent : null}
              />
              <AutoColorSelect
                idPrefix="diseno-fondo"
                label="Color de fondo"
                help={`Automático: el fondo de la plantilla${ground.tone === "dark" ? " (oscuro)" : ""}.`}
                swatches={BACKGROUND_SWATCHES}
                value={draft.background}
                autoColor={ground.background}
                onChange={(hex) => update({ background: hex })}
                error={fieldErrors.background_color}
                notice={
                  colorPreview.backgroundToned
                    ? NOTICES.backgroundToned
                    : colorPreview.backgroundAdjusted
                      ? NOTICES.background
                      : null
                }
              />
            </div>
          </DesignCard>

          <DesignCard
            id="diseno-letra"
            title="Letra de los títulos"
            description="Nombre del local, categorías y platos. El resto se queda en una letra muy legible."
          >
            <FontPicker
              value={draft.font}
              onChange={(font) => update({ font })}
              template={template}
              templateName={templateName}
              labelledBy="diseno-letra-titulo"
              error={fieldErrors.font_family}
            />
          </DesignCard>

          {generalError ? <StatusAlert tone="error">{generalError}</StatusAlert> : null}
        </fieldset>

        <aside
          aria-label="Vista previa de la carta"
          className="hidden lg:sticky lg:top-6 lg:block lg:max-h-[calc(100svh-3rem)] lg:overflow-y-auto"
        >
          <DesignPreview placement="aside" active={isDesktop} {...previewProps} />
        </aside>
      </div>

      <DesignSaveBar
        summary={summary}
        pending={pending}
        onSave={save}
        onDiscard={discard}
        statusRef={statusRef}
        desktop={isDesktop}
        comingSoon={
          viewing && viewingName
            ? {
                text: comingSoonBarText(viewingName, savedName),
                backName: draftName,
                viewingName,
                onBack: stopViewing,
              }
            : null
        }
        previewTitle={viewingName ? `Vista previa: ${viewingName}` : "Vista previa en vivo"}
        // Desde `lg`, sin iframe (y la hoja se cierra): una sola vista previa cargada.
        preview={(close) => (
          <DesignPreview placement="sheet" active={!isDesktop} onEscape={close} showHeading={false} {...previewProps} />
        )}
      />
    </div>
  );
}

/** Tarjeta de Diseño (Pencil: blanca, radio 20, padding 24, título Bricolage 20). */
function DesignCard({
  id,
  title,
  description,
  children,
}: {
  id: string;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={`${id}-titulo`} className="flex min-w-0 flex-col gap-4 rounded-[20px] border bg-card p-5 sm:p-6">
      <div className="flex flex-col gap-1">
        <h2 id={`${id}-titulo`} className="font-display text-xl leading-tight font-bold">
          {title}
        </h2>
        <p id={`${id}-descripcion`} className="text-sm text-muted-foreground">
          {description}
        </p>
      </div>
      {children}
    </section>
  );
}
