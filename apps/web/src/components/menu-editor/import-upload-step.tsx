"use client";

import { IMPORT_MAX_IMAGES } from "@cartela/shared/menu-import";
import { ImagePlusIcon, XIcon } from "lucide-react";
import { useRef, useState, type DragEvent } from "react";

import { StatusAlert } from "@/components/common/status-alert";
import { Button } from "@/components/ui/button";
import { DialogClose, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { IMPORT_ACCEPT } from "@/lib/menu-editor/import-images";
import { IMPORT_PRIVACY_TEXT, IMPORT_PRIVACY_TITLE } from "@/lib/menu-editor/import-messages";
import { cn } from "@/lib/utils";

export type PhotoItem = { id: string; file: File; url: string };

/**
 * Paso 1 de «Importar desde foto»: aviso de privacidad (antes de subir nada), elegir de 1 a 6
 * fotos con miniaturas y «Leer carta». No llama a ninguna API: solo recoge las fotos.
 */
export function ImportUploadStep({
  photos,
  error,
  notice,
  retry,
  onAdd,
  onRemove,
  onRead,
}: {
  photos: readonly PhotoItem[];
  /** Error al volver del paso 2 o al elegir una foto que no se abre. */
  error?: string | null;
  /** Aviso (más de 6 fotos elegidas). */
  notice?: string | null;
  /** Tras un fallo del proveedor el botón pasa a «Reintentar». */
  retry?: boolean;
  onAdd: (files: File[]) => void;
  onRemove: (id: string) => void;
  onRead: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const full = photos.length >= IMPORT_MAX_IMAGES;

  function onDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setDragging(false);
    if (!full) onAdd(Array.from(event.dataTransfer.files));
  }

  return (
    <div className="flex flex-col gap-5">
      <DialogHeader className="pr-10 text-left">
        <DialogTitle>Importar desde foto</DialogTitle>
        <DialogDescription>
          Haz una foto a tu carta en papel y la IA propondrá categorías, platos, precios y alérgenos. Tú lo revisas
          todo antes de guardar nada.
        </DialogDescription>
      </DialogHeader>

      <StatusAlert tone="info" title={IMPORT_PRIVACY_TITLE}>
        {IMPORT_PRIVACY_TEXT}
      </StatusAlert>

      <label
        htmlFor="importar-fotos"
        onDragOver={(event) => {
          event.preventDefault();
          if (!full) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={cn(
          "flex min-h-11 flex-col items-center gap-2 rounded-md border-[1.5px] border-dashed border-border-strong px-4 py-5 text-center",
          "has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring has-[:focus-visible]:ring-offset-2",
          full ? "opacity-70" : "cursor-pointer hover:bg-muted",
          dragging && "bg-primary-soft",
        )}
      >
        <input
          ref={inputRef}
          id="importar-fotos"
          type="file"
          multiple
          accept={IMPORT_ACCEPT}
          disabled={full}
          className="sr-only"
          onChange={(event) => {
            onAdd(Array.from(event.target.files ?? []));
            event.target.value = "";
          }}
        />
        <span
          aria-hidden="true"
          className={cn(
            "inline-flex h-12 items-center justify-center gap-2 rounded-md bg-secondary px-5 text-base font-bold text-secondary-foreground",
            full && "opacity-50",
          )}
        >
          <ImagePlusIcon className="size-5" />
          Elegir fotos
        </span>
        <span className="text-[13px] text-muted-foreground">
          {full ? (
            "Has llegado al máximo de 6 fotos."
          ) : (
            <>
              Hasta 6 fotos. PNG, JPG o WebP.<span className="max-md:hidden"> Puedes arrastrarlas aquí.</span>
            </>
          )}
        </span>
      </label>

      {photos.length > 0 ? (
        <div className="flex flex-col gap-3">
          <p aria-live="polite" className="text-[15px] font-bold">
            Fotos elegidas: {photos.length} de {IMPORT_MAX_IMAGES}
          </p>
          <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4">
            {photos.map((photo, index) => (
              <li key={photo.id} className="relative aspect-square">
                {/* Miniatura local (blob:): next/image no aplica. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photo.url}
                  alt={`Foto ${index + 1} de la carta`}
                  className="size-full rounded-md border object-cover"
                />
                <button
                  type="button"
                  aria-label={`Quitar la foto ${index + 1}`}
                  onClick={() => {
                    onRemove(photo.id);
                    inputRef.current?.focus();
                  }}
                  className="absolute top-1 right-1 inline-flex size-11 cursor-pointer items-center justify-center rounded-md border bg-card outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring"
                >
                  <XIcon aria-hidden="true" className="size-4" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {notice ? <StatusAlert tone="warning">{notice}</StatusAlert> : null}
      {error ? <StatusAlert tone="error">{error}</StatusAlert> : null}

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <DialogClose asChild>
          <Button type="button" variant="secondary">
            Cancelar
          </Button>
        </DialogClose>
        <Button type="button" disabled={photos.length === 0} onClick={onRead}>
          {retry ? "Reintentar" : "Leer carta"}
        </Button>
      </div>
    </div>
  );
}
