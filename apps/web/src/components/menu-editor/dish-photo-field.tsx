"use client";

import { CameraIcon, ImageUpIcon, Trash2Icon, Undo2Icon } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { ALLOWED_IMAGE_TYPES, maxImageMegabytes, validateImageFile } from "@/lib/api/files";

/** Cambio de foto pendiente de guardar. */
export type PhotoChange = { kind: "keep" } | { kind: "new"; file: File } | { kind: "remove" };

/**
 * Foto opcional del plato (diseños eVTMn y yFOCi). Escritorio: miniatura de 160 × 120 con
 * «Cambiar foto» y «Quitar foto»; sin foto, recuadro discontinuo y «Subir foto». Móvil: la foto
 * a todo el ancho con «Cambiar» encima. No sube nada: el editor sube al guardar.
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
      <p id={helpId} className="text-sm text-muted-foreground max-md:sr-only">
        Opcional. PNG, JPG o WebP, hasta {maxMb} MB. Se recorta en cuadrado en la lista.
        {change.kind === "remove" ? " La foto se quitará al guardar." : null}
        {change.kind === "new" ? " La foto nueva se sube al guardar." : null}
      </p>
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:gap-5">
        {shown ? (
          <div className="relative">
            {/* eslint-disable-next-line @next/next/no-img-element -- vista previa (blob: o fichero público de la API) en el panel */}
            <img
              src={shown}
              alt="Foto del plato"
              className="aspect-[12/5] w-full rounded-md bg-muted object-cover md:aspect-[4/3] md:w-40"
            />
            <Button
              type="button"
              variant="neutral"
              onClick={pick}
              aria-describedby={helpId}
              className="absolute right-3 bottom-3 shadow-toast md:hidden"
            >
              <CameraIcon aria-hidden="true" />
              Cambiar<span className="sr-only"> foto</span>
            </Button>
          </div>
        ) : (
          <button
            type="button"
            onClick={pick}
            aria-describedby={helpId}
            className="flex aspect-[12/5] w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-md border-[1.5px] border-dashed border-border-strong bg-muted text-[15px] font-bold text-foreground outline-none hover:border-ring focus-visible:ring-[3px] focus-visible:ring-ring md:aspect-[4/3] md:w-40"
          >
            <ImageUpIcon aria-hidden="true" className="size-6 text-muted-foreground" />
            <span className="md:sr-only">Subir foto</span>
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
        <div className="flex flex-wrap items-center gap-2 md:flex-col md:items-start">
          {shown ? (
            <>
              <Button type="button" variant="secondary" onClick={pick} aria-describedby={helpId} className="max-md:hidden">
                <ImageUpIcon aria-hidden="true" />
                Cambiar foto
              </Button>
              <Button
                type="button"
                variant="ghost"
                className="text-destructive hover:bg-destructive-soft hover:text-destructive"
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
            <Button type="button" variant="secondary" onClick={() => onChange({ kind: "keep" })}>
              <Undo2Icon aria-hidden="true" />
              Deshacer
            </Button>
          ) : (
            <Button type="button" variant="secondary" onClick={pick} aria-describedby={helpId} className="max-md:hidden">
              <ImageUpIcon aria-hidden="true" />
              Subir foto
            </Button>
          )}
        </div>
      </div>
      {error ? (
        <p role="alert" className="text-[13px] font-semibold text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
