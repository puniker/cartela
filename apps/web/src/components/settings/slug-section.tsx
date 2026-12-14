"use client";

import { SLUG_MAX_LENGTH } from "@cartela/shared/slug";
import { CircleAlertIcon, CircleCheckIcon, Link2Icon, PencilIcon } from "lucide-react";
import { useId, useState, type FormEvent } from "react";

import { useSlugAvailability, type SlugStatus } from "@/components/business/use-slug-availability";
import { StatusAlert } from "@/components/common/status-alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { fieldBoxClasses } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";

import { SettingsSection } from "./settings-section";
import { useSettingsSave } from "./use-settings-save";

/**
 * «Dirección de la carta» (Pencil euAYZ y V2PrT): la dirección actual y «Cambiar», que abre un
 * diálogo con la nueva dirección (disponibilidad en vivo). La antigua sigue funcionando y redirige
 * a la nueva (308): los QR impresos siguen valiendo.
 */
export function SlugSection({ businessId, currentSlug, siteUrl }: { businessId: string; currentSlug: string; siteUrl: string }) {
  const [open, setOpen] = useState(false);
  const host = siteUrl.replace(/^https?:\/\//, "").replace(/\/+$/, "");

  return (
    <SettingsSection id="ajustes-direccion" title="Dirección de la carta" description="Es la dirección a la que lleva tu QR.">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-muted py-3 pr-3 pl-4">
        <p className="min-w-0 text-base break-all">
          <span className="text-muted-foreground">{host}/c/</span>
          <span className="font-bold">{currentSlug}</span>
        </p>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button type="button" variant="secondary" size="sm">
              <PencilIcon aria-hidden="true" />
              Cambiar
              <span className="sr-only"> la dirección de la carta</span>
            </Button>
          </DialogTrigger>
          <DialogContent showCloseButton={false} className="sm:max-w-[540px]">
            {/* Se monta al abrir: cada vez empieza con la dirección actual. */}
            {open ? (
              <SlugForm
                businessId={businessId}
                currentSlug={currentSlug}
                host={host}
                onDone={() => setOpen(false)}
              />
            ) : null}
          </DialogContent>
        </Dialog>
      </div>
    </SettingsSection>
  );
}

function SlugForm({
  businessId,
  currentSlug,
  host,
  onDone,
}: {
  businessId: string;
  currentSlug: string;
  host: string;
  onDone: () => void;
}) {
  const id = useId();
  const inputId = `${id}-slug`;
  const statusId = `${id}-estado`;
  const [slug, setSlug] = useState(currentSlug);
  const status = useSlugAvailability(slug, { businessId, initialSlug: currentSlug });
  const { pending, state, save, fieldErrors } = useSettingsSave(businessId);

  const changed = slug !== currentSlug;
  const canSave = changed && status.state === "available" && !pending;
  const serverError = fieldErrors.slug ?? null;
  const invalid = Boolean(serverError) || status.state === "taken" || status.state === "invalid";

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSave) return;
    save(
      { slug },
      { successMessage: "Dirección cambiada. El QR del panel ya lleva a la nueva.", onSuccess: onDone },
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-x-4 gap-y-5 sm:grid-cols-[44px_minmax(0,1fr)]">
      <span
        aria-hidden="true"
        className="flex size-11 items-center justify-center rounded-md bg-warning-soft text-warning-foreground"
      >
        <Link2Icon className="size-5" />
      </span>
      <div className="flex min-w-0 flex-col gap-5">
        <DialogHeader className="text-left">
          <DialogTitle>¿Cambiar la dirección de tu carta?</DialogTitle>
          <DialogDescription>Tus QR impresos siguen valiendo: la dirección antigua llevará a la nueva.</DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-2">
          <Label htmlFor={inputId}>Nueva dirección</Label>
          <div
            className={cn(
              fieldBoxClasses,
              "flex h-12 items-center gap-1 px-3.5 focus-within:border-ring focus-within:ring-1 focus-within:ring-ring",
              invalid && "border-2 border-destructive",
            )}
          >
            <span aria-hidden="true" className="shrink-0 text-muted-foreground">
              {host}/c/
            </span>
            <input
              id={inputId}
              name="slug"
              value={slug}
              onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/\s+/g, "-"))}
              maxLength={SLUG_MAX_LENGTH}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              inputMode="url"
              aria-invalid={invalid || undefined}
              aria-describedby={statusId}
              disabled={pending}
              className="min-w-0 flex-1 bg-transparent font-bold outline-none focus-visible:outline-none"
            />
          </div>
          <SlugStatusLine id={statusId} status={status} changed={changed} serverError={serverError} />
        </div>

        {state.status === "error" && !serverError ? <StatusAlert tone="error">{state.error}</StatusAlert> : null}

        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="secondary" disabled={pending}>
              Cancelar
            </Button>
          </DialogClose>
          <Button type="submit" disabled={!canSave} aria-busy={pending || undefined}>
            {pending ? <Spinner aria-hidden="true" role={undefined} aria-label={undefined} /> : null}
            {pending ? "Cambiando…" : "Cambiar dirección"}
          </Button>
        </DialogFooter>
      </div>
    </form>
  );
}

const RULES = "Solo minúsculas, números y guiones.";

/** Estado de la nueva dirección, anunciado (aria-live): disponible, ocupada, no válida… */
function SlugStatusLine({
  id,
  status,
  changed,
  serverError,
}: {
  id: string;
  status: SlugStatus;
  changed: boolean;
  serverError: string | null;
}) {
  let tone: "ok" | "error" | "muted" = "muted";
  let text = changed ? RULES : `Es la dirección actual. ${RULES}`;
  if (serverError) {
    tone = "error";
    text = serverError;
  } else if (!changed) {
    // Sin cambios: el hook no consulta (cuenta como libre), pero no hay nada que decir.
  } else if (status.state === "checking") {
    text = "Comprobando…";
  } else if (status.state === "available") {
    tone = "ok";
    text = `Disponible. ${RULES}`;
  } else if (status.state === "taken" || status.state === "invalid" || status.state === "error") {
    tone = "error";
    text = status.message;
  }
  const Icon = tone === "ok" ? CircleCheckIcon : tone === "error" ? CircleAlertIcon : null;

  return (
    <p
      id={id}
      aria-live="polite"
      className={cn(
        "flex min-h-5 items-start gap-1.5 text-[13px]",
        tone === "ok" && "font-semibold text-success",
        tone === "error" && "font-semibold text-destructive",
        tone === "muted" && "text-muted-foreground",
      )}
    >
      {Icon ? <Icon aria-hidden="true" className="mt-px size-4 shrink-0" /> : null}
      {text}
    </p>
  );
}
