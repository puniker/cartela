"use client";

import { useTheme } from "next-themes";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { toast } from "sonner";

import { StatusAlert } from "@/components/common/status-alert";
import { ColorPicker } from "@/components/settings/color-picker";
import { SettingsSection } from "@/components/settings/settings-section";
import { TemplatePicker } from "@/components/settings/template-picker";
import { Separator } from "@/components/ui/separator";
import { getLogoUrl } from "@/lib/api/files";
import { uploadImage } from "@/lib/api/upload";
import type { BusinessSummary } from "@/lib/auth/session";
import { setBusinessLogoAction } from "@/lib/business/actions";
import {
  designPatch,
  designValuesFrom,
  isDesignDirty,
  previewSummary,
  TEMPLATE_NAMES,
  type DesignValues,
  type LogoDraft,
} from "@/lib/design/draft";
import { NETWORK_ERROR } from "@/lib/errors";
import { DARK_PAGE, LIGHT_PAGE } from "@/lib/menu-colors";
import { menuPath } from "@/lib/public-menu/routing";
import { resolveMenuTemplate } from "@/lib/public-menu/template";
import { getColorPreview } from "@/lib/settings/appearance";
import { updateBusinessSettingsAction } from "@/lib/settings/actions";
import {
  BACKGROUND_SWATCHES,
  COLOR_SWATCHES,
  isMenuTemplateId,
  type SettingsColumn,
  type TemplateOption,
} from "@/lib/settings/validation";

import { DesignPreview, type PreviewTheme } from "./design-preview";
import { DesignSaveBar } from "./design-save-bar";
import { FontPicker } from "./font-picker";
import { LogoPicker } from "./logo-picker";
import { OptionalColorPicker } from "./optional-color-picker";

type FieldErrors = Partial<Record<SettingsColumn, string>>;

const subscribe = () => () => {};

const NOTICES = {
  primary: "Hemos ajustado un poco el tono del color principal en los textos para que se lean bien en el móvil.",
  accent: "Hemos ajustado un poco el tono del acento para que se lea bien sobre el fondo.",
  background: "Hemos aclarado u oscurecido un poco el fondo para que el texto se lea bien.",
} as const;

/**
 * Editor de Diseño (specs/diseno-carta/spec.md §9): la página entera es un borrador (plantilla,
 * colores, tipografía y logo) con vista previa en vivo y un único «Guardar diseño».
 * Guardado: 1) `PATCH` con lo cambiado (server action, revalida la carta); 2) logo (subida con
 * ticket + `setBusinessLogoAction`, que también revalida). Si falla el 1 no se sigue.
 */
export function DesignEditor({
  business,
  templates,
}: {
  business: BusinessSummary;
  /** Catálogo de plantillas o `null` si no se ha podido cargar (§9.10). */
  templates: TemplateOption[] | null;
}) {
  const includeTemplate = templates !== null;
  const [saved, setSaved] = useState<DesignValues>(() => designValuesFrom(business));
  const [savedLogoPath, setSavedLogoPath] = useState(business.logo_path);
  const [draft, setDraft] = useState<DesignValues>(saved);
  const [logo, setLogo] = useState<LogoDraft>({ kind: "keep" });
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [generalError, setGeneralError] = useState<string | null>(null);
  // Cambia al descartar: vuelve a montar los bloques (limpia textos a medias y errores locales).
  const [resetKey, setResetKey] = useState(0);
  const [pending, startTransition] = useTransition();
  const statusRef = useRef<HTMLParagraphElement>(null);

  // Tema de la vista previa: el del panel hasta que se elige otro («Claro» hasta montar).
  const { resolvedTheme } = useTheme();
  const mounted = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const panelTheme: PreviewTheme = mounted && resolvedTheme === "dark" ? "dark" : "light";
  const [chosenTheme, setChosenTheme] = useState<PreviewTheme | null>(null);
  const previewTheme = chosenTheme ?? panelTheme;

  // La URL `blob:` del logo nuevo se revoca al cambiar de borrador o al salir.
  const blobUrl = logo.kind === "new" ? logo.url : null;
  useEffect(
    () => () => {
      if (blobUrl) URL.revokeObjectURL(blobUrl);
    },
    [blobUrl],
  );

  const template = includeTemplate && isMenuTemplateId(draft.template) ? draft.template : resolveMenuTemplate(saved.template);
  const templateName = templates?.find((t) => t.id === template)?.name ?? TEMPLATE_NAMES[template];
  const preview = useMemo(
    () => getColorPreview(draft.primary, template, { accent: draft.accent, background: draft.background }),
    [draft.primary, draft.accent, draft.background, template],
  );
  const savedLogoUrl = getLogoUrl(savedLogoPath);
  const logoUrl = logo.kind === "new" ? logo.url : logo.kind === "remove" ? null : savedLogoUrl;
  const dirty = isDesignDirty(draft, saved, logo, { includeTemplate });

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
    setLogo({ kind: "keep" });
    setFieldErrors({});
    setGeneralError(null);
    setResetKey((k) => k + 1);
    // «Descartar cambios» desaparece: el foco va al estado («Todo guardado.»).
    statusRef.current?.focus();
  }

  function save() {
    const patch = designPatch(draft, saved, { includeTemplate });
    const logoChange = logo;
    setGeneralError(null);
    setFieldErrors({});

    startTransition(async () => {
      let patched = false;
      try {
        if (Object.keys(patch).length > 0) {
          const result = await updateBusinessSettingsAction(business.id, patch);
          if (!result.ok) {
            fail(result.error, result.fieldErrors ?? {});
            return;
          }
          // Lo guardado pasa a ser el borrador, con los valores normalizados por la API.
          const next = designValuesFrom(result.data.business);
          setSaved(next);
          setDraft(next);
          patched = true;
        }

        if (logoChange.kind !== "keep") {
          let path: string | null = null;
          let outcome: { ok: true } | { ok: false; error: string };
          if (logoChange.kind === "new") {
            const upload = await uploadImage({ businessId: business.id, kind: "logo" }, logoChange.file);
            if (upload.ok) path = upload.path;
            outcome = upload.ok ? await setBusinessLogoAction(business.id, upload.path) : upload;
          } else {
            outcome = await setBusinessLogoAction(business.id, null);
          }
          if (!outcome.ok) {
            // El resto queda guardado; el logo sigue en el borrador.
            fail(patched ? `Hemos guardado el diseño, pero no el logo. ${outcome.error}` : outcome.error);
            return;
          }
          setSavedLogoPath(path);
          setLogo({ kind: "keep" });
        }

        toast.success("Diseño guardado.");
        // «Guardar diseño» queda desactivado (sin cambios): el foco va al estado («Todo guardado.»).
        statusRef.current?.focus();
      } catch {
        fail(patched ? `Hemos guardado el diseño, pero no el logo. ${NETWORK_ERROR}` : NETWORK_ERROR);
      }
    });
  }

  const summary = previewSummary({
    templateName,
    primary: draft.primary,
    accent: draft.accent,
    background: draft.background,
    font: draft.font,
    theme: previewTheme,
    hasLogo: logoUrl !== null,
  });

  const previewProps = {
    theme: previewTheme,
    onThemeChange: setChosenTheme,
    template,
    colors: preview.colors,
    font: draft.font,
    name: business.name,
    location: business.location,
    logoUrl,
    summary,
    menuUrl: menuPath(business.slug),
  };

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_22rem] xl:grid-cols-[minmax(0,1fr)_24rem]">
      <div className="flex min-w-0 flex-col gap-6">
        <fieldset key={resetKey} disabled={pending} className="m-0 flex min-w-0 flex-col gap-6 border-0 p-0">
          <SettingsSection
            id="diseno-plantilla"
            title="Plantilla"
            description="La estructura de la carta. Puedes cambiarla cuando quieras; tus platos no cambian."
          >
            {templates ? (
              <TemplatePicker
                templates={templates}
                value={draft.template}
                onChange={(id) => update({ template: id })}
                colors={preview.colors}
                font={draft.font}
                businessName={business.name}
                logoUrl={logoUrl}
                error={fieldErrors.template_id}
                hideLegend
              />
            ) : (
              <StatusAlert tone="error">
                No hemos podido cargar las plantillas. Recarga la página para cambiar de plantilla; el resto del diseño sí
                se puede guardar.
              </StatusAlert>
            )}
          </SettingsSection>

          <SettingsSection
            id="diseno-colores"
            title="Colores"
            description="Los colores de tu local en la carta. Siempre ajustamos lo justo para que todo se lea bien."
          >
            <ColorPicker
              idPrefix="diseno-principal"
              legend="Color principal"
              description="Botones, la categoría activa y los detalles de la plantilla."
              swatches={COLOR_SWATCHES}
              value={draft.primary}
              onChange={(hex) => update({ primary: hex })}
              error={fieldErrors.primary_color}
              notice={preview.primaryAdjusted ? NOTICES.primary : null}
            />
            <Separator />
            <OptionalColorPicker
              idPrefix="diseno-acento"
              legend="Color de acento"
              description="Precios, subrayados y adornos de los títulos. En automático, el mismo que el principal."
              swatches={COLOR_SWATCHES}
              value={draft.accent}
              onChange={(hex) => update({ accent: hex })}
              auto={{
                ariaLabel: "Automático (el color principal)",
                color: draft.primary,
                dot: { style: { backgroundColor: draft.primary } },
              }}
              error={fieldErrors.accent_color}
              notice={preview.accentAdjusted ? NOTICES.accent : null}
            />
            <Separator />
            <OptionalColorPicker
              idPrefix="diseno-fondo"
              legend="Color de fondo"
              description={
                draft.background
                  ? "El fondo de la carta. En automático, blanco en modo claro y casi negro en modo oscuro. En modo oscuro usamos una versión oscura de este color para que la carta siga siendo oscura."
                  : "El fondo de la carta. En automático, blanco en modo claro y casi negro en modo oscuro."
              }
              swatches={BACKGROUND_SWATCHES}
              value={draft.background}
              onChange={(hex) => update({ background: hex })}
              auto={{
                ariaLabel: "Automático (blanco o negro según el tema)",
                color: panelTheme === "dark" ? DARK_PAGE : LIGHT_PAGE,
                dot: { className: "bg-background ring-1 ring-input" },
              }}
              error={fieldErrors.background_color}
              notice={preview.backgroundAdjusted ? NOTICES.background : null}
            />
          </SettingsSection>

          <SettingsSection
            id="diseno-tipografia"
            title="Tipografía"
            description="La letra del nombre del local, las categorías y los platos."
          >
            <FontPicker
              value={draft.font}
              onChange={(font) => update({ font })}
              template={template}
              templateName={templateName}
              labelledBy="diseno-tipografia-titulo"
              error={fieldErrors.font_family}
            />
          </SettingsSection>

          <SettingsSection
            id="diseno-logo"
            title="Logo"
            description="Aparece en la cabecera de la carta y en la hoja del QR."
          >
            <LogoPicker savedUrl={savedLogoUrl} value={logo} onChange={setLogo} />
          </SettingsSection>
        </fieldset>

        {generalError ? <StatusAlert tone="error">{generalError}</StatusAlert> : null}

        <DesignSaveBar
          dirty={dirty}
          pending={pending}
          onSave={save}
          onDiscard={discard}
          statusRef={statusRef}
          preview={<DesignPreview idPrefix="diseno-vista-hoja" className="mx-auto max-w-sm" {...previewProps} />}
        />
      </div>

      <aside
        aria-label="Vista previa de la carta"
        className="hidden lg:sticky lg:top-20 lg:block lg:max-h-[calc(100svh-6rem)] lg:overflow-y-auto"
      >
        <DesignPreview idPrefix="diseno-vista-lateral" {...previewProps} />
      </aside>
    </div>
  );
}
