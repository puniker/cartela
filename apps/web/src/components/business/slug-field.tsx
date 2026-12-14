"use client";

import { SLUG_MAX_LENGTH } from "@cartela/shared/slug";
import { CircleAlertIcon, CircleCheckIcon, LoaderCircleIcon, TriangleAlertIcon } from "lucide-react";

import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

import type { SlugStatus } from "./use-slug-availability";

/**
 * Dirección de la carta («Dirección de tu carta» del onboarding): una sola caja con el prefijo
 * de la URL pública en gris, el slug en negrita y el estado a la derecha (comprobando,
 * disponible u ocupado). El estado se anuncia (aria-live) y lo calcula `useSlugAvailability`
 * en el componente padre. El prefijo es un `<label>` del campo: se lee y, al pulsarlo, enfoca.
 */
export function SlugField({
  value,
  onChange,
  status,
  siteUrl,
  error,
  hint,
  placeholder,
  label = "Dirección de tu carta",
  id = "campo-slug",
  name = "slug",
}: {
  value: string;
  onChange: (value: string) => void;
  status: SlugStatus;
  siteUrl: string;
  error?: string | null;
  hint?: string;
  placeholder?: string;
  label?: string;
  id?: string;
  name?: string;
}) {
  const message =
    status.state === "checking"
      ? "Comprobando…"
      : status.state === "available"
        ? "Disponible."
        : status.state === "taken"
          ? `«${value}» ya la usa otro local. Prueba con otra.`
          : status.state === "invalid" || status.state === "error"
            ? status.message
            : "";
  const tone =
    status.state === "available"
      ? "text-success"
      : status.state === "checking" || status.state === "idle"
        ? "text-muted-foreground"
        : "text-destructive";
  const invalid = Boolean(error) || status.state === "taken" || status.state === "invalid";
  // Si el estado ya explica el problema (ocupada o formato), el error del servidor lo repetiría.
  const extraError = error && status.state !== "taken" && status.state !== "invalid" ? error : null;
  const helpText = hint ?? "Solo minúsculas sin tildes, números y guiones. Es la dirección a la que lleva el QR.";

  const host = siteUrl.replace(/^https?:\/\//, "").replace(/\/+$/, "");

  return (
    <div data-slot="field" className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <div
        className={cn(
          "flex h-[52px] w-full min-w-0 items-center gap-0.5 rounded-md border-[1.5px] border-input bg-card px-3.5 transition-[border-color,box-shadow]",
          "focus-within:border-ring focus-within:ring-1 focus-within:ring-ring",
          invalid && "border-2 border-destructive focus-within:border-destructive focus-within:ring-destructive",
        )}
      >
        <label htmlFor={id} className="max-w-[55%] shrink-0 cursor-text truncate text-base text-muted-foreground">
          {host}/c/
        </label>
        <input
          id={id}
          name={name}
          value={value}
          onChange={(e) => onChange(e.target.value.toLowerCase().replace(/\s+/g, "-"))}
          maxLength={SLUG_MAX_LENGTH}
          placeholder={placeholder}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          inputMode="url"
          aria-invalid={invalid ? true : undefined}
          aria-describedby={`${id}-estado ${id}-ayuda${extraError ? ` ${id}-error` : ""}`}
          className="h-full min-w-0 flex-1 bg-transparent text-base font-bold text-foreground outline-none placeholder:font-normal placeholder:text-muted-foreground"
        />
        <StatusIcon state={status.state} />
      </div>
      <p className="flex flex-wrap gap-x-1 text-[13px] leading-snug">
        <span id={`${id}-estado`} aria-live="polite" className={cn("font-semibold empty:hidden", tone)}>
          {message}
        </span>
        <span id={`${id}-ayuda`} className="text-muted-foreground">
          {helpText}
        </span>
      </p>
      {extraError ? (
        <p id={`${id}-error`} className="flex items-start gap-1.5 text-[13px] font-semibold text-destructive">
          <TriangleAlertIcon aria-hidden="true" className="mt-px size-3.5 shrink-0" />
          <span>{extraError}</span>
        </p>
      ) : null}
    </div>
  );
}

function StatusIcon({ state }: { state: SlugStatus["state"] }) {
  const base = "size-5 shrink-0";
  if (state === "checking") return <LoaderCircleIcon aria-hidden="true" className={cn(base, "animate-spin text-muted-foreground")} />;
  if (state === "available") return <CircleCheckIcon aria-hidden="true" className={cn(base, "text-success")} />;
  if (state === "taken" || state === "invalid" || state === "error") {
    return <CircleAlertIcon aria-hidden="true" className={cn(base, "text-destructive")} />;
  }
  return null;
}
