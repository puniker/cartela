"use client";

import { DEFAULT_QR_DESIGN, QR_ICON_SIZE_DEFAULT, assessQrLegibility, type QrDesign } from "@cartela/shared/qr";
import type { QrDesignResponse } from "@cartela/shared/schemas";
import { CircleIcon, RotateCcwIcon, ScanLineIcon, SquareIcon, SquircleIcon, UtensilsCrossedIcon } from "lucide-react";
import { startTransition, useActionState, useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";

import { saveQrDesignAction } from "@/app/panel/qr/actions";
import { BusinessAvatar, businessInitials } from "@/app/panel/_components/business-avatar";
import { LogoSymbol } from "@/components/brand/logo";
import { ComingSoonBadge } from "@/components/common/coming-soon-badge";
import { StatusAlert } from "@/components/common/status-alert";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ActionResult } from "@/lib/actions";
import { NETWORK_ERROR } from "@/lib/errors";
import {
  QR_DOT_SHAPES,
  qrCenterChoiceOf,
  qrCenterOptions,
  qrDotShapeOf,
  qrTitleFieldValue,
  withCenterChoice,
  withDotShape,
  withTitleText,
  type QrCenterChoice,
  type QrDotShape,
} from "@/lib/qr-design/controls";
import {
  buildQrDesignPayload,
  describeQrDesign,
  hasUnsavedChanges,
  isDefaultQrDesign,
  isSameQrDesign,
  normalizeQrDesign,
  qrModuleSwatches,
  qrSaveBlockReason,
  qrSaveStatus,
  qrTitleLength,
} from "@/lib/qr-design/editor-state";
import { renderQrSvg, type QrLogoSource } from "@/lib/qr-design/render-svg";
import { cn } from "@/lib/utils";

import { QrCodeColor } from "./qr-code-color";
import { QrDownloads, type QrDownloadGate } from "./qr-downloads";
import { QrIssueAlerts, QrLegibilityLive } from "./qr-legibility";
import { QrPosterGallery } from "./qr-poster-gallery";
import { QR_PREVIEW_DESC_ID, QrPreviewImage } from "./qr-preview";
import { QrDiscardButton, QrSaveButton, QrSaveReason, QrSaveStatusText } from "./qr-save-controls";
import { QrSegmented } from "./qr-segmented";

type SaveResult = ActionResult<QrDesignResponse> | null;
type ServerError = { error: string; fieldErrors: Record<string, string> };

const COLOR_ISSUES = ["low_contrast", "contrast_below_recommended", "inverted"] as const;
const TITLE_PLACEHOLDER = "Carta · Menu · Karta";

const SHAPE_ICONS: Record<QrDotShape, ReactNode> = {
  square: <SquareIcon aria-hidden="true" className="hidden size-4 shrink-0 min-[400px]:block" />,
  rounded: <SquircleIcon aria-hidden="true" className="hidden size-4 shrink-0 min-[400px]:block" />,
  dots: <CircleIcon aria-hidden="true" className="hidden size-4 shrink-0 min-[400px]:block" />,
};

/**
 * Editor del QR (`/panel/qr`, Pencil Dl3YS): «Personalizar» (color, forma de los puntos, texto
 * encima y centro del código), vista previa con «Guardar diseño del QR», «Descargar el QR» y
 * «Carteles para imprimir». Admin y personal. Montar con `key={business.id}`.
 *
 * La vista previa y las miniaturas usan el diseño EN EDICIÓN; las descargas, el GUARDADO (por
 * eso se bloquean con cambios sin guardar). Los controles traducen cada elección a los campos
 * del diseño (`lib/qr-design/controls.ts`); los del diseño anterior que ya no tienen control
 * (fondo, tamaño del icono) se conservan y «Volver al diseño original» los restablece.
 */
export function QrEditor({
  businessId,
  businessName,
  primaryColor,
  logoPath,
  initial,
  url,
  shortUrl,
  logoUrl,
  isAdmin,
}: {
  businessId: string;
  businessName: string;
  primaryColor: string;
  logoPath: string | null;
  initial: QrDesignResponse;
  /** URL que codifica el QR (`getMenuQrUrl`: la pública con `#qr`). */
  url: string;
  /** La misma URL sin protocolo, para los carteles. */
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

  // Vista previa: diferida para que el selector de color no bloquee la UI.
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
    toast("Diseño original recuperado. Guárdalo para aplicarlo.", {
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

  const colorsAlertId = "qr-colores-aviso";
  const titleError = serverError?.fieldErrors.title_text ?? null;
  const titleValue = qrTitleFieldValue(design);
  const centerOptions = qrCenterOptions(design).map((option) => ({
    ...option,
    icon: centerIcon(option.value, { name: businessName, logoPath, primaryColor }),
  }));
  const colorIssue = legibility.issues.some((issue) => (COLOR_ISSUES as readonly string[]).includes(issue.code));

  return (
    <>
      <p id={QR_PREVIEW_DESC_ID} className="sr-only">
        {describeQrDesign(design, { hasLogo })}
      </p>
      <QrLegibilityLive legibility={legibility} />

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-6">
        {/* Vista previa: primero en móvil (se ve lo que se cambia); a la derecha desde `lg`. */}
        <section
          aria-label="Vista previa y guardado"
          className="flex flex-col items-center justify-center gap-5 self-stretch rounded-lg bg-muted p-5 sm:p-8 lg:order-2"
        >
          <div className="flex w-full max-w-[16rem] flex-col items-center gap-3 rounded-lg bg-white p-5 shadow-dialog sm:max-w-[22rem] sm:gap-4 sm:p-6">
            <QrPreviewImage qr={qr} businessName={businessName} className="w-full max-w-[17rem]" />
            {/* Papel: siempre blanco con tinta oscura, como el cartel impreso. */}
            <p className="text-[15px] font-bold text-black">{businessName}</p>
          </div>
          <div className="flex w-full max-w-[22rem] flex-col items-center gap-2">
            <div className="flex w-full flex-wrap justify-center gap-2">
              {dirty ? <QrDiscardButton dirty={dirty} saving={saving} onDiscard={discard} short /> : null}
              <QrSaveButton reason={saveReason} reasonId="qr-guardar-motivo" onSave={save} label="Guardar diseño del QR" />
            </div>
            <QrSaveStatusText status={status} />
            <QrSaveReason id="qr-guardar-motivo" reason={saveReason} className="text-center" />
            {serverError ? <StatusAlert tone="error">{serverError.error}</StatusAlert> : null}
          </div>
        </section>

        <section aria-labelledby="qr-personalizar" className="flex min-w-0 flex-col gap-5 rounded-lg border bg-card p-5 sm:p-6 lg:order-1">
          <h2 id="qr-personalizar" className="font-display text-xl leading-tight font-bold">
            Personalizar
          </h2>

          <div className="flex flex-col gap-3">
            <QrCodeColor
              id="qr-color"
              swatches={qrModuleSwatches(primaryColor).slice(0, 4)}
              value={design.foreground}
              onChange={(foreground) => replaceDesign({ ...design, foreground })}
              invalid={lowContrast}
              describedBy={colorsAlertId}
            />
            <div id={colorsAlertId}>
              {colorIssue ? (
                <QrIssueAlerts legibility={legibility} codes={COLOR_ISSUES} iconSize={design.icon_size} isAdmin={isAdmin} />
              ) : (
                <p className="inline-flex min-h-8 items-center gap-2 rounded-sm bg-success-soft px-3 py-1.5 text-[13px] font-bold text-success">
                  <ScanLineIcon aria-hidden="true" className="size-4 shrink-0" />
                  Buen contraste: se lee con cualquier móvil
                </p>
              )}
            </div>
            {serverError?.fieldErrors.foreground ? <FieldError>{serverError.fieldErrors.foreground}</FieldError> : null}
          </div>

          <QrSegmented
            id="qr-forma"
            label="Forma de los puntos"
            value={qrDotShapeOf(design)}
            options={QR_DOT_SHAPES.map((shape) => ({ ...shape, icon: SHAPE_ICONS[shape.value] }))}
            onChange={(shape) => replaceDesign(withDotShape(design, shape))}
          />

          <div className="flex flex-col gap-2">
            <Label htmlFor="qr-titulo">Texto encima del código</Label>
            <Input
              id="qr-titulo"
              value={titleValue}
              placeholder={TITLE_PLACEHOLDER}
              autoComplete="off"
              aria-invalid={titleError ? true : undefined}
              aria-describedby={`qr-titulo-ayuda${titleError ? " qr-titulo-error" : ""}`}
              onChange={(e) => replaceDesign(withTitleText(design, e.target.value))}
            />
            <div className="flex items-start justify-between gap-3">
              <p id="qr-titulo-ayuda" className="text-[13px] text-muted-foreground">
                Ponlo en varios idiomas para que el turista sepa qué es. Déjalo vacío si no quieres texto.
              </p>
              <span aria-hidden="true" className="shrink-0 text-[13px] text-muted-foreground tabular-nums">
                {qrTitleLength(titleValue)}/40
              </span>
            </div>
            {titleError ? <FieldError id="qr-titulo-error">{titleError}</FieldError> : null}
          </div>

          <div className="flex flex-col gap-3">
            <QrSegmented<QrCenterChoice>
              id="qr-centro"
              label="Centro del código"
              value={qrCenterChoiceOf(design)}
              options={centerOptions}
              onChange={(choice) => replaceDesign(withCenterChoice(design, choice))}
            />
            <QrIssueAlerts
              legibility={legibility}
              codes={["logo_missing", "icon_too_large"]}
              iconSize={design.icon_size}
              isAdmin={isAdmin}
            />
            {legibility.issues.some((issue) => issue.code === "icon_too_large") ? (
              // El tamaño del icono ya no tiene control: un diseño anterior con el icono grande se arregla aquí.
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="self-start"
                onClick={() => replaceDesign({ ...design, icon_size: QR_ICON_SIZE_DEFAULT })}
              >
                Reducir el icono
              </Button>
            ) : null}
            <div className="flex flex-wrap items-center gap-3 rounded-md border-[1.5px] border-dashed p-3">
              {/* Apagado (Pencil: opacidad 35 %). El logo es imagen y admite la opacidad; las iniciales
                  son texto y deben llegar a 4,5:1 (AA): van en `muted-foreground` sobre `muted`. */}
              {logoPath ? (
                <BusinessAvatar
                  business={{ name: businessName, logoPath, primaryColor }}
                  className="size-10 rounded-sm opacity-40"
                />
              ) : (
                <span
                  aria-hidden="true"
                  className="flex size-10 shrink-0 items-center justify-center rounded-sm bg-muted font-display text-sm font-bold text-muted-foreground"
                >
                  {businessInitials(businessName)}
                </span>
              )}
              <div className="flex min-w-[10rem] flex-1 flex-col">
                <p className="text-[15px] font-bold text-muted-foreground">Tu logo en el centro</p>
                <p className="text-[13px] text-muted-foreground">El de tu local, en lugar del símbolo.</p>
              </div>
              <ComingSoonBadge />
            </div>
          </div>

          <Button
            type="button"
            variant="ghost"
            className={cn("self-start", isDefault && "cursor-not-allowed opacity-50")}
            aria-disabled={isDefault || undefined}
            aria-describedby="qr-restablecer-ayuda"
            onClick={reset}
          >
            <RotateCcwIcon aria-hidden="true" />
            Volver al diseño original
          </Button>
          <p id="qr-restablecer-ayuda" className="sr-only">
            Negro sobre blanco, con puntos cuadrados, sin texto y con el símbolo de Cartela en el centro.
          </p>
        </section>

        <QrDownloads gate={gate} className="lg:order-3" />
        <QrPosterGallery
          url={url}
          shortUrl={shortUrl}
          businessName={businessName}
          design={previewDesign}
          logo={logo}
          gate={gate}
          className="lg:order-4"
        />
      </div>
    </>
  );
}

/** Icono de cada opción de «Centro del código». */
function centerIcon(
  choice: QrCenterChoice,
  business: { name: string; logoPath: string | null; primaryColor: string },
): ReactNode {
  if (choice === "none") return null;
  if (choice === "cubiertos") return <UtensilsCrossedIcon aria-hidden="true" className="size-4 shrink-0" />;
  if (choice === "logo") return <BusinessAvatar business={business} size="sm" className="size-5 rounded-xs text-[10px]" />;
  if (choice === "cartela") return <LogoSymbol size={18} />;
  return null;
}
