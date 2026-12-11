"use client";

import { DEFAULT_QR_DESIGN, assessQrLegibility, type QrDesign } from "@cartela/shared/qr";
import type { QrDesignResponse } from "@cartela/shared/schemas";
import { CircleCheckIcon, RotateCcwIcon } from "lucide-react";
import { startTransition, useActionState, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { saveQrDesignAction } from "@/app/panel/qr/actions";
import { StatusAlert } from "@/components/common/status-alert";
import { SaveBar } from "@/components/menu-editor/editor-top-bar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FieldDescription, FieldGroup, FieldLegend, FieldSeparator, FieldSet } from "@/components/ui/field";
import type { ActionResult } from "@/lib/actions";
import { NETWORK_ERROR } from "@/lib/errors";
import {
  QR_BACKGROUND_SWATCHES,
  buildQrDesignPayload,
  describeQrDesign,
  formatContrast,
  hasUnsavedChanges,
  isDefaultQrDesign,
  isSameQrDesign,
  normalizeQrDesign,
  qrModuleSwatches,
  qrSaveBlockReason,
  qrSaveStatus,
} from "@/lib/qr-design/editor-state";
import { renderQrSvg, type QrLogoSource } from "@/lib/qr-design/render-svg";
import { cn } from "@/lib/utils";

import { QrColorPicker } from "./qr-color-picker";
import { QrDownloads, type QrDownloadGate } from "./qr-downloads";
import { QrIconOptions } from "./qr-icon-options";
import { QrIssueAlerts, QrLegibilityBadge, QrLegibilityList, QrLegibilityLive } from "./qr-legibility";
import { QrPosterGallery } from "./qr-poster-gallery";
import { QR_PREVIEW_DESC_ID, QrPreviewDialog, QrPreviewImage } from "./qr-preview";
import { QrDiscardButton, QrSaveButton, QrSaveReason, QrSaveStatusText } from "./qr-save-controls";
import { QrShapeOptions } from "./qr-shape-options";
import { QrTitleOptions } from "./qr-title-options";

type SaveResult = ActionResult<QrDesignResponse> | null;
type ServerError = { error: string; fieldErrors: Record<string, string> };

const COLOR_ISSUES = ["low_contrast", "contrast_below_recommended", "inverted"] as const;

/**
 * Editor del QR (`/panel/qr`, ux §2–§6): cards «Diseño del QR», «Descargar el QR» y
 * «Plantillas para imprimir», que comparten el diseño en edición, el guardado y el estado
 * «cambios sin guardar». Admin y personal. Montar con `key={business.id}`.
 *
 * La vista previa y las miniaturas usan el diseño EN EDICIÓN; las descargas, el GUARDADO
 * (por eso se bloquean con cambios sin guardar).
 */
export function QrEditor({
  businessId,
  businessName,
  primaryColor,
  initial,
  url,
  shortUrl,
  logoUrl,
  isAdmin,
}: {
  businessId: string;
  businessName: string;
  primaryColor: string;
  initial: QrDesignResponse;
  /** URL pública de la carta (la que codifica el QR). */
  url: string;
  /** La misma URL sin protocolo, para las plantillas. */
  shortUrl: string;
  logoUrl: string | null;
  isAdmin: boolean;
}) {
  const [design, setDesign] = useState<QrDesign>(initial.design);
  const [saved, setSaved] = useState<QrDesign>(initial.design);
  const [updatedAt, setUpdatedAt] = useState<string | null>(initial.updated_at);
  const [serverError, setServerError] = useState<ServerError | null>(null);
  const submitted = useRef<QrDesign | null>(null);

  const [, saveAction, saving] = useActionState<SaveResult, FormData>(async (previous, formData) => {
    let result: ActionResult<QrDesignResponse>;
    try {
      result = await saveQrDesignAction(previous, formData);
    } catch {
      result = { ok: false, error: NETWORK_ERROR };
    }
    if (result.ok) {
      const next = result.data.design;
      const sent = submitted.current;
      setSaved(next);
      setUpdatedAt(result.data.updated_at);
      // Lo normalizado por la API sustituye a lo enviado, salvo que se haya seguido editando.
      setDesign((current) => (sent && isSameQrDesign(current, sent) ? next : current));
      setServerError(null);
      toast.success("Diseño del QR guardado.");
    } else {
      setServerError({ error: result.error, fieldErrors: result.fieldErrors ?? {} });
      toast.error(result.error);
    }
    return result;
  }, null);

  const hasLogo = logoUrl !== null;
  const legibility = assessQrLegibility(design, { hasLogo });
  const dirty = hasUnsavedChanges(design, saved);
  const saveReason = qrSaveBlockReason({ design, saved, legibility, saving });
  const status = qrSaveStatus({ saving, dirty, updatedAt });
  const lowContrast = legibility.level === "error";

  // Vista previa: diferida para que arrastrar el slider o el selector de color no bloquee la UI.
  const deferredDesign = useDeferredValue(design);
  const logo = useMemo<QrLogoSource>(() => (logoUrl ? { href: logoUrl } : null), [logoUrl]);
  const previewDesign = useMemo(() => normalizeQrDesign(deferredDesign), [deferredDesign]);
  const qr = useMemo(() => renderQrSvg({ url, design: previewDesign, logo }), [url, previewDesign, logo]);

  useEffect(() => {
    if (!dirty) return;
    function onBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
    }
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  function replaceDesign(next: QrDesign) {
    setDesign(next);
    setServerError(null);
  }

  function patchDesign(patch: Partial<QrDesign>) {
    setDesign((current) => ({ ...current, ...patch }));
    setServerError(null);
  }

  function save() {
    if (saveReason) return;
    const payload = buildQrDesignPayload(design);
    submitted.current = design;
    const formData = new FormData();
    formData.set("business_id", businessId);
    formData.set("design", JSON.stringify(payload));
    startTransition(() => saveAction(formData));
  }

  function discard() {
    if (!dirty || saving) return;
    const previous = design;
    replaceDesign(saved);
    toast("Cambios descartados.", { action: { label: "Deshacer", onClick: () => replaceDesign(previous) } });
  }

  const isDefault = isDefaultQrDesign(design);
  function reset() {
    if (isDefault) return;
    const previous = design;
    replaceDesign(DEFAULT_QR_DESIGN);
    toast("Diseño restablecido. Guárdalo para aplicarlo.", {
      action: { label: "Deshacer", onClick: () => replaceDesign(previous) },
    });
  }

  const gate: QrDownloadGate = {
    locked: dirty || saving,
    dirty,
    saving,
    saveReason,
    onSave: save,
    onDiscard: discard,
  };

  const fieldErrors = serverError?.fieldErrors ?? {};
  const colorsAlertId = "qr-colores-aviso";

  return (
    <>
      <p id={QR_PREVIEW_DESC_ID} className="sr-only">
        {describeQrDesign(design, { hasLogo })}
      </p>
      <QrLegibilityLive legibility={legibility} />

      <Card role="region" aria-labelledby="qr-diseno">
        <CardHeader>
          <CardTitle>
            <h2 id="qr-diseno">Diseño del QR</h2>
          </CardTitle>
          <CardDescription>
            Elige los colores, la forma, el título y el icono. La vista previa cambia al momento; guarda el diseño para
            usarlo en las descargas y las plantillas.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
          {/* Tira de vista previa (< lg): sticky solo mientras el editor está en pantalla. */}
          <div className="sticky top-14 z-[5] -mx-6 flex items-center gap-4 border-b bg-card/95 px-6 py-2 backdrop-blur supports-[backdrop-filter]:bg-card/80 lg:hidden">
            <div className="shrink-0 rounded-md bg-muted p-1.5">
              <QrPreviewImage qr={qr} businessName={businessName} fit="box" className="size-24" />
            </div>
            <div className="flex min-w-0 flex-col gap-1.5">
              <QrLegibilityBadge legibility={legibility} />
              <QrSaveStatusText status={status} className="md:hidden" />
              <QrPreviewDialog
                qr={qr}
                businessName={businessName}
                legibility={legibility}
                iconSize={design.icon_size}
                isAdmin={isAdmin}
              />
            </div>
          </div>

          {/* Controles */}
          <div className="flex min-w-0 flex-col gap-6">
            <FieldGroup className="gap-6">
              <FieldSet className="min-w-0 gap-5">
                <FieldLegend className="mb-0 text-base font-semibold">Colores</FieldLegend>
                <QrColorPicker
                  legend="Color de los módulos"
                  idPrefix="qr-color-modulos"
                  swatches={qrModuleSwatches(primaryColor)}
                  swatchesLabel="Colores sugeridos para los módulos"
                  paletteLabel="Elegir otro color de los módulos en la paleta"
                  value={design.foreground}
                  onChange={(foreground) => patchDesign({ foreground })}
                  invalid={lowContrast}
                  describedBy={lowContrast ? colorsAlertId : undefined}
                  error={fieldErrors.foreground}
                />
                <QrColorPicker
                  legend="Color del fondo"
                  idPrefix="qr-color-fondo"
                  swatches={QR_BACKGROUND_SWATCHES}
                  swatchesLabel="Colores sugeridos para el fondo"
                  paletteLabel="Elegir otro color del fondo en la paleta"
                  value={design.background}
                  onChange={(background) => patchDesign({ background })}
                  invalid={lowContrast}
                  describedBy={lowContrast ? colorsAlertId : undefined}
                  error={fieldErrors.background}
                />
                <div id={colorsAlertId}>
                  {legibility.issues.some((issue) => (COLOR_ISSUES as readonly string[]).includes(issue.code)) ? (
                    <QrIssueAlerts
                      legibility={legibility}
                      codes={COLOR_ISSUES}
                      iconSize={design.icon_size}
                      isAdmin={isAdmin}
                    />
                  ) : (
                    <ContrastOk contrast={legibility.contrast} />
                  )}
                </div>
              </FieldSet>

              <FieldSeparator />
              <QrShapeOptions design={design} onChange={patchDesign} />
              <FieldSeparator />
              <QrTitleOptions design={design} onChange={replaceDesign} serverError={fieldErrors.title_text} />
              <FieldSeparator />
              <QrIconOptions
                design={design}
                onChange={patchDesign}
                legibility={legibility}
                logoUrl={logoUrl}
                isAdmin={isAdmin}
              />
              <FieldSeparator />
            </FieldGroup>

            <div className="flex flex-col gap-2">
              <Button
                type="button"
                variant="outline"
                className={cn("self-start", isDefault && "cursor-not-allowed opacity-50")}
                aria-disabled={isDefault || undefined}
                aria-describedby="qr-restablecer-ayuda"
                onClick={reset}
              >
                <RotateCcwIcon aria-hidden="true" />
                Restablecer diseño
              </Button>
              <FieldDescription id="qr-restablecer-ayuda">
                Vuelve al QR negro sobre blanco, sin título ni icono.
              </FieldDescription>
            </div>

            {serverError ? (
              <StatusAlert tone="error" className="lg:hidden">
                {serverError.error}
              </StatusAlert>
            ) : null}
          </div>

          {/* Barra de guardar (< lg): sticky abajo en móvil, estática al pie entre md y lg. */}
          <SaveBar className="-mx-6 px-6 md:mx-0 md:justify-between md:px-0 lg:hidden">
            <div className="flex flex-col gap-1">
              <QrSaveStatusText status={status} className="hidden md:flex" />
              <QrSaveReason id="qr-guardar-motivo-barra" reason={saveReason} />
            </div>
            <div className="grid grid-cols-2 gap-2 md:flex md:items-center">
              <QrDiscardButton dirty={dirty} saving={saving} onDiscard={discard} short />
              <QrSaveButton reason={saveReason} reasonId="qr-guardar-motivo-barra" onSave={save} />
            </div>
          </SaveBar>

          {/* Columna de vista previa (lg+): después de los controles en el DOM. */}
          <div className="hidden flex-col gap-4 lg:sticky lg:top-20 lg:flex lg:self-start">
            <div className="rounded-lg border bg-muted p-3">
              <QrPreviewImage qr={qr} businessName={businessName} className="mx-auto w-full max-w-72" />
            </div>
            <div className="flex flex-col gap-2">
              <QrLegibilityBadge legibility={legibility} />
              <QrLegibilityList legibility={legibility} />
            </div>
            <QrSaveStatusText status={status} />
            {serverError ? <StatusAlert tone="error">{serverError.error}</StatusAlert> : null}
            <div className="flex justify-end gap-2">
              <QrDiscardButton dirty={dirty} saving={saving} onDiscard={discard} />
              <QrSaveButton reason={saveReason} reasonId="qr-guardar-motivo" onSave={save} />
            </div>
            <QrSaveReason id="qr-guardar-motivo" reason={saveReason} />
          </div>
        </CardContent>
      </Card>

      <QrDownloads gate={gate} />
      <QrPosterGallery
        url={url}
        shortUrl={shortUrl}
        businessName={businessName}
        design={previewDesign}
        logo={logo}
        gate={gate}
      />
    </>
  );
}

/** Mensaje de colores cuando no hay avisos de contraste (ux §3.1). */
function ContrastOk({ contrast }: { contrast: number }) {
  return (
    <p className="flex items-start gap-2 text-sm text-muted-foreground">
      <CircleCheckIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-success" />
      Contraste {formatContrast(contrast)}:1: se lee bien.
    </p>
  );
}
