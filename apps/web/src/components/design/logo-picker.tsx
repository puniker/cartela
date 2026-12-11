"use client";

import { ImageIcon, Trash2Icon, UploadIcon } from "lucide-react";
import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { ALLOWED_IMAGE_TYPES, maxImageMegabytes, validateImageFile } from "@/lib/api/files";
import type { LogoDraft } from "@/lib/design/draft";

const HELP_ID = "diseno-logo-ayuda";
const ERROR_ID = "diseno-logo-error";

/**
 * Logo del local dentro del borrador de Diseño (specs/diseno-carta/spec.md §9.6): se elige
 * aquí y se sube (o se quita) al pulsar «Guardar diseño». La URL `blob:` del logo nuevo la
 * crea este componente y la revoca el editor al cambiar de borrador.
 */
export function LogoPicker({
  savedUrl,
  value,
  onChange,
}: {
  /** Logo guardado (URL pública) o `null`. */
  savedUrl: string | null;
  value: LogoDraft;
  onChange: (logo: LogoDraft) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const mainButtonRef = useRef<HTMLButtonElement>(null);
  const [error, setError] = useState<string | null>(null);

  const isNew = value.kind === "new";
  const shownUrl = value.kind === "new" ? value.url : value.kind === "remove" ? null : savedUrl;
  const describedBy = error ? `${HELP_ID} ${ERROR_ID}` : HELP_ID;

  function onFile(file: File | undefined) {
    if (!file) return;
    const check = validateImageFile(file, "logo");
    if (!check.ok) {
      // El borrador no cambia.
      setError(check.error);
      return;
    }
    setError(null);
    onChange({ kind: "new", file, url: URL.createObjectURL(file) });
  }

  function remove() {
    setError(null);
    // Quitar un logo nuevo sin logo guardado = volver a «sin cambios».
    onChange(savedUrl ? { kind: "remove" } : { kind: "keep" });
    // «Quitar logo» desaparece: el foco pasa al botón principal (que sigue montado).
    mainButtonRef.current?.focus();
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-4">
        {shownUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- logo local (blob:) o fichero público de la API
          <img
            src={shownUrl}
            alt={isNew ? "Logo nuevo, sin guardar" : "Logo actual"}
            className="size-16 shrink-0 rounded-lg border bg-white object-contain"
          />
        ) : (
          <>
            <span
              aria-hidden="true"
              className="flex size-16 shrink-0 items-center justify-center rounded-lg border border-dashed bg-muted text-muted-foreground"
            >
              <ImageIcon className="size-6" />
            </span>
            <span className="text-sm text-muted-foreground">Sin logo</span>
          </>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        <Button
          ref={mainButtonRef}
          type="button"
          variant="outline"
          aria-describedby={describedBy}
          onClick={() => inputRef.current?.click()}
        >
          <UploadIcon aria-hidden="true" />
          {shownUrl ? "Cambiar logo" : "Subir logo"}
        </Button>
        {shownUrl ? (
          <Button type="button" variant="ghost" aria-describedby={describedBy} onClick={remove}>
            <Trash2Icon aria-hidden="true" />
            Quitar logo
          </Button>
        ) : null}
        <input
          ref={inputRef}
          type="file"
          accept={ALLOWED_IMAGE_TYPES.join(",")}
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(event) => {
            onFile(event.target.files?.[0]);
            // Permite volver a elegir el mismo fichero.
            event.target.value = "";
          }}
        />
      </div>

      <p id={HELP_ID} className="text-sm text-muted-foreground">
        {`PNG, JPG o WebP. Máximo ${maxImageMegabytes("logo")} MB. Mejor con fondo transparente.`}
      </p>
      {error ? <FieldError id={ERROR_ID}>{error}</FieldError> : null}

      {/* Siempre montado (vacío si no aplica) para que se anuncie al rellenarse. */}
      <p role="status" className="text-sm text-muted-foreground empty:sr-only">
        {value.kind === "new"
          ? "El logo nuevo se guardará al pulsar «Guardar diseño»."
          : value.kind === "remove"
            ? "El logo se quitará al pulsar «Guardar diseño»."
            : null}
      </p>
    </div>
  );
}
