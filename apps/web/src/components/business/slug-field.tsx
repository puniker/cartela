"use client";

import { SLUG_MAX_LENGTH } from "@cartela/shared/slug";

import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { cn } from "@/lib/utils";

import type { SlugStatus } from "./use-slug-availability";

/**
 * Campo de slug con prefijo de la URL pública y estado de disponibilidad anunciado
 * (aria-live). El estado lo calcula `useSlugAvailability` en el componente padre.
 */
export function SlugField({
  value,
  onChange,
  status,
  siteUrl,
  error,
  hint,
  id = "campo-slug",
  name = "slug",
}: {
  value: string;
  onChange: (value: string) => void;
  status: SlugStatus;
  siteUrl: string;
  error?: string | null;
  hint?: string;
  id?: string;
  name?: string;
}) {
  const message =
    status.state === "checking"
      ? "Comprobando…"
      : status.state === "available"
        ? "Disponible"
        : status.state === "taken" || status.state === "invalid" || status.state === "error"
          ? status.message
          : "";
  const tone =
    status.state === "available"
      ? "text-success"
      : status.state === "checking" || status.state === "idle"
        ? "text-muted-foreground"
        : "text-destructive";
  const invalid = Boolean(error) || status.state === "taken" || status.state === "invalid";

  const host = siteUrl.replace(/^https?:\/\//, "");

  return (
    <Field data-invalid={error ? true : undefined} className="gap-2">
      <FieldLabel htmlFor={id}>Dirección de tu carta</FieldLabel>
      <div
        className={cn(
          "flex h-11 w-full min-w-0 items-stretch overflow-hidden rounded-md border border-input shadow-xs transition-[color,box-shadow] md:h-9 dark:bg-input/30",
          "focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring",
          invalid && "border-destructive focus-within:ring-destructive",
        )}
      >
        <span className="flex max-w-[60%] shrink-0 items-center truncate border-r bg-muted px-3 text-sm text-muted-foreground">
          {host}/c/
        </span>
        <input
          id={id}
          name={name}
          value={value}
          onChange={(e) => onChange(e.target.value.toLowerCase().replace(/\s+/g, "-"))}
          maxLength={SLUG_MAX_LENGTH}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          inputMode="url"
          aria-invalid={invalid ? true : undefined}
          aria-describedby={`${id}-ayuda ${id}-estado${error ? ` ${id}-error` : ""}`}
          className="min-w-0 flex-1 bg-transparent px-3 text-base outline-none md:text-sm"
        />
      </div>
      <p id={`${id}-estado`} aria-live="polite" className={cn("min-h-5 text-sm font-medium", tone)}>
        {message}
      </p>
      <FieldDescription id={`${id}-ayuda`}>
        {hint ?? "Solo minúsculas sin tildes, números y guiones. Es la dirección a la que lleva el QR."}
      </FieldDescription>
      {error ? <FieldError id={`${id}-error`}>{error}</FieldError> : null}
    </Field>
  );
}
