"use client";

import { CheckIcon, CircleCheckIcon, CircleDotIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import {
  QR_SAVE_BLOCK_MESSAGES,
  QR_SAVE_STATUS_LABELS,
  type QrSaveBlockReason,
  type QrSaveStatus,
} from "@/lib/qr-design/editor-state";
import { cn } from "@/lib/utils";

/** Texto de estado: «Cambios sin guardar», «Diseño guardado»… (ux §4.1). No es live. */
export function QrSaveStatusText({ status, className }: { status: QrSaveStatus; className?: string }) {
  return (
    <p className={cn("flex items-center gap-2 text-sm", className)}>
      {status === "saving" ? <Spinner aria-hidden="true" role={undefined} aria-label={undefined} /> : null}
      {status === "dirty" ? <CircleDotIcon aria-hidden="true" className="size-4 shrink-0 text-warning-foreground" /> : null}
      {status === "saved" ? (
        <CircleCheckIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
      ) : null}
      <span className={status === "dirty" ? "font-medium" : "text-muted-foreground"}>
        {QR_SAVE_STATUS_LABELS[status]}
      </span>
    </p>
  );
}

/**
 * Motivo por el que no se puede guardar (`aria-describedby` del botón). Visible salvo «sin
 * cambios», que es solo para lectores de pantalla. Siempre montado para que el id exista.
 */
export function QrSaveReason({
  id,
  reason,
  className,
}: {
  id: string;
  reason: QrSaveBlockReason | null;
  className?: string;
}) {
  const text = reason && reason !== "saving" ? QR_SAVE_BLOCK_MESSAGES[reason] : "";
  return (
    <p
      id={id}
      className={cn(
        "text-sm",
        reason === "low_contrast" || reason === "title_missing" ? "text-destructive" : "sr-only",
        className,
      )}
    >
      {text}
    </p>
  );
}

/**
 * «Guardar diseño». Si no se puede guardar usa `aria-disabled` (no `disabled`): sigue siendo
 * enfocable y anuncia el motivo con `aria-describedby`.
 */
export function QrSaveButton({
  reason,
  reasonId,
  onSave,
  label = "Guardar diseño",
  className,
}: {
  reason: QrSaveBlockReason | null;
  reasonId: string;
  onSave: () => void;
  /** Texto del botón (p. ej. «Guardar diseño del QR»). */
  label?: string;
  className?: string;
}) {
  const saving = reason === "saving";
  const blocked = reason !== null;
  return (
    <Button
      type="button"
      aria-disabled={blocked || undefined}
      aria-busy={saving || undefined}
      aria-describedby={blocked && !saving ? reasonId : undefined}
      onClick={() => {
        if (!blocked) onSave();
      }}
      className={cn(blocked && "cursor-not-allowed opacity-50", className)}
    >
      {saving ? <Spinner aria-hidden="true" role={undefined} aria-label={undefined} /> : <CheckIcon aria-hidden="true" />}
      {saving ? "Guardando…" : label}
    </Button>
  );
}

/** «Descartar cambios»: vuelve al diseño guardado. `aria-disabled` si no hay cambios. */
export function QrDiscardButton({
  dirty,
  saving,
  onDiscard,
  short = false,
  className,
}: {
  dirty: boolean;
  saving: boolean;
  onDiscard: () => void;
  /** Texto visible «Descartar» (+ « cambios» solo para lectores), para la barra móvil. */
  short?: boolean;
  className?: string;
}) {
  const blocked = !dirty || saving;
  return (
    <Button
      type="button"
      variant="secondary"
      aria-disabled={blocked || undefined}
      onClick={() => {
        if (!blocked) onDiscard();
      }}
      className={cn(blocked && "cursor-not-allowed opacity-50", className)}
    >
      {short ? (
        <>
          Descartar<span className="sr-only"> cambios</span>
        </>
      ) : (
        "Descartar cambios"
      )}
    </Button>
  );
}
