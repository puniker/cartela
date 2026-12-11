"use client";

import { ImagePlusIcon, RefreshCwIcon, Trash2Icon, Undo2Icon } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { ALLOWED_IMAGE_TYPES, maxImageMegabytes, validateImageFile } from "@/lib/api/files";

/** Cambio de foto pendiente de guardar. */
export type PhotoChange = { kind: "keep" } | { kind: "new"; file: File } | { kind: "remove" };

/**
 * Foto opcional del plato (§8.5). Sin foto: zona de carga con borde discontinuo que abre la
 * cámara o la galería. Con foto: vista previa 4:3 y botones "Cambiar foto" y "Quitar foto".
 * No sube nada: el editor sube al guardar.
 */
export function DishPhotoField({
  currentUrl,
  change,
  onChange,
}: {
  currentUrl: string | null;
  change: PhotoChange;
  onChange: (change: PhotoChange) => void;
}) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const file = change.kind === "new" ? change.file : null;
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );

  const shown = change.kind === "remove" ? null : (preview ?? currentUrl);
  const maxMb = maxImageMegabytes("dish_image");
  const helpId = `${inputId}-ayuda`;

  function pick() {
    inputRef.current?.click();
  }

  return (
    <div className="flex flex-col gap-3">
      {shown ? (
        // eslint-disable-next-line @next/next/no-img-element -- vista previa (blob: o fichero público de la API) en el panel
        <img
          src={shown}
          alt="Vista previa de la foto del plato"
          className="aspect-[4/3] w-full max-w-sm rounded-lg border bg-muted object-cover"
        />
      ) : (
        <button
          type="button"
          onClick={pick}
          aria-describedby={helpId}
          className="flex aspect-[4/3] w-full max-w-sm flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed bg-muted/40 p-4 text-center text-sm text-muted-foreground outline-none transition-colors hover:border-ring hover:bg-muted focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring"
        >
          <span className="flex size-10 items-center justify-center rounded-full bg-background">
            <ImagePlusIcon aria-hidden="true" className="size-5 text-foreground" />
          </span>
          <span className="font-medium text-foreground">Añadir foto</span>
          <span>Desde la cámara o la galería</span>
        </button>
      )}
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept={ALLOWED_IMAGE_TYPES.join(",")}
        aria-label="Foto del plato"
        className="sr-only"
        tabIndex={-1}
        onChange={(event) => {
          const picked = event.target.files?.[0] ?? null;
          event.target.value = "";
          if (!picked) return;
          const result = validateImageFile(picked, "dish_image");
          if (!result.ok) {
            setError(result.error);
            return;
          }
          setError(null);
          onChange({ kind: "new", file: picked });
        }}
      />
      <div className="flex flex-wrap gap-2">
        {shown ? (
          <>
            <Button type="button" variant="outline" onClick={pick} aria-describedby={helpId}>
              <RefreshCwIcon aria-hidden="true" />
              Cambiar foto
            </Button>
            <Button
              type="button"
              variant="outline"
              className="text-destructive hover:text-destructive"
              onClick={() => {
                setError(null);
                onChange(currentUrl ? { kind: "remove" } : { kind: "keep" });
              }}
            >
              <Trash2Icon aria-hidden="true" />
              Quitar foto
            </Button>
          </>
        ) : change.kind === "remove" ? (
          <Button type="button" variant="outline" onClick={() => onChange({ kind: "keep" })}>
            <Undo2Icon aria-hidden="true" />
            Deshacer
          </Button>
        ) : null}
      </div>
      <p id={helpId} className="text-sm text-muted-foreground">
        PNG, JPG o WebP. Máximo {maxMb} MB.
        {change.kind === "remove" ? " La foto se quitará al guardar." : null}
        {change.kind === "new" ? " La foto nueva se subirá al guardar." : null}
      </p>
      {error ? (
        <p role="alert" className="text-sm font-medium text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
