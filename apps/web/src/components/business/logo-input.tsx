"use client";

import { ImagePlusIcon, ImageUpIcon, Trash2Icon, TriangleAlertIcon } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { ALLOWED_IMAGE_TYPES, maxImageMegabytes, validateImageFile } from "@/lib/api/files";
import { cn } from "@/lib/utils";

/** Tamaño legible de un fichero («1,2 MB», «640 KB»). */
export function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / 1024 / 1024).toLocaleString("es-ES", { maximumFractionDigits: 1 })} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024)).toLocaleString("es-ES")} KB`;
}

/**
 * Selector de logo («Onboarding · 2 Logo»). Controlado: el padre guarda el `File` y su URL
 * `blob:` (para la vista previa) y lo sube cuando tenga el `business_id`. Aquí solo se valida
 * tipo y tamaño (UX; la API vuelve a comprobarlo).
 *
 * - Sin logo: zona discontinua con `fallback` (las iniciales) y «Elegir foto o archivo».
 * - Con logo: tarjeta con la imagen, nombre, tamaño, «Cambiar» y «Quitar».
 *
 * El `<input type="file">` está oculto: lo abren los botones (con nombre accesible propio).
 */
export function LogoInput({
  file,
  previewUrl,
  onFileChange,
  fallback,
  status,
  disabled = false,
  id = "campo-logo",
}: {
  file: File | null;
  previewUrl: string | null;
  onFileChange: (file: File | null) => void;
  /** Lo que se verá sin logo (p. ej. las iniciales del local). */
  fallback?: ReactNode;
  /** Texto bajo el nombre del fichero (por defecto, solo el tamaño). */
  status?: ReactNode;
  disabled?: boolean;
  id?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const helpId = `${id}-ayuda`;
  const errorId = `${id}-error`;
  const describedBy = error ? `${helpId} ${errorId}` : helpId;

  function choose() {
    inputRef.current?.click();
  }

  return (
    <div data-slot="field" className="flex flex-col gap-2.5">
      <input
        ref={inputRef}
        id={id}
        type="file"
        accept={ALLOWED_IMAGE_TYPES.join(",")}
        tabIndex={-1}
        aria-hidden="true"
        className="hidden"
        disabled={disabled}
        onChange={(event) => {
          const selected = event.target.files?.[0] ?? null;
          event.target.value = "";
          if (!selected) return;
          const result = validateImageFile(selected, "logo");
          if (!result.ok) {
            setError(result.error);
            return;
          }
          setError(null);
          onFileChange(selected);
        }}
      />

      {file && previewUrl ? (
        <div className="flex flex-wrap items-center gap-4 rounded-[20px] border bg-card p-5 sm:flex-nowrap lg:p-6">
          {/* eslint-disable-next-line @next/next/no-img-element -- vista previa local (blob:) */}
          <img
            src={previewUrl}
            alt="Tu logo"
            className="size-[72px] shrink-0 rounded-[18px] border bg-white object-contain lg:size-[88px]"
          />
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <p className="truncate text-[15px] font-bold text-foreground">{file.name}</p>
            <p className="text-[13px] text-muted-foreground">{status ?? formatFileSize(file.size)}</p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Button type="button" variant="secondary" disabled={disabled} onClick={choose} aria-describedby={describedBy}>
              <ImagePlusIcon aria-hidden="true" />
              Cambiar
            </Button>
            <Button
              type="button"
              variant="neutral"
              size="icon"
              disabled={disabled}
              onClick={() => {
                setError(null);
                onFileChange(null);
              }}
              aria-label="Quitar el logo"
            >
              <Trash2Icon aria-hidden="true" />
            </Button>
          </div>
        </div>
      ) : (
        <div
          className={cn(
            "flex flex-col items-center gap-3 rounded-[20px] border-2 border-dashed border-input bg-card p-7 text-center",
            error && "border-destructive",
          )}
        >
          {fallback}
          <p className="text-[15px] font-bold text-foreground">Así se verá sin logo</p>
          <Button
            type="button"
            variant="secondary"
            disabled={disabled}
            onClick={choose}
            aria-describedby={describedBy}
            className="w-full"
          >
            <ImageUpIcon aria-hidden="true" />
            Elegir foto o archivo
          </Button>
        </div>
      )}

      <p id={helpId} className="text-[13px] text-muted-foreground">
        PNG, JPG o WebP, hasta {maxImageMegabytes("logo")} MB. Queda mejor cuadrado y con fondo.
      </p>
      {error ? (
        <p id={errorId} role="alert" className="flex items-start gap-1.5 text-[13px] font-semibold text-destructive">
          <TriangleAlertIcon aria-hidden="true" className="mt-px size-3.5 shrink-0" />
          <span>{error}</span>
        </p>
      ) : null}
    </div>
  );
}
