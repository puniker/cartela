"use client";

import { useEffect, useState } from "react";

import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ALLOWED_IMAGE_TYPES, maxImageMegabytes, validateImageFile } from "@/lib/api/files";

/**
 * Selector de logo con validación de tipo/tamaño en cliente y vista previa local.
 * No sube nada: el padre recibe el `File` y lo sube cuando tenga el `business_id`.
 */
export function LogoInput({
  onFileChange,
  currentUrl,
  id = "campo-logo",
}: {
  onFileChange: (file: File | null) => void;
  currentUrl?: string | null;
  id?: string;
}) {
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  const shown = preview ?? currentUrl ?? null;

  return (
    <Field data-invalid={error ? true : undefined} className="gap-2">
      <FieldLabel htmlFor={id}>
        Logo <span className="font-normal text-muted-foreground">(opcional)</span>
      </FieldLabel>
      <div className="flex items-center gap-4">
        {shown ? (
          // eslint-disable-next-line @next/next/no-img-element -- vista previa local (blob:) o fichero público de la API
          <img src={shown} alt="Vista previa del logo" className="size-16 shrink-0 rounded-lg border bg-white object-contain" />
        ) : null}
        <Input
          id={id}
          type="file"
          accept={ALLOWED_IMAGE_TYPES.join(",")}
          aria-describedby={`${id}-ayuda${error ? ` ${id}-error` : ""}`}
          aria-invalid={error ? true : undefined}
          className="cursor-pointer file:mr-3 file:cursor-pointer"
          onChange={(event) => {
            const file = event.target.files?.[0] ?? null;
            if (preview) URL.revokeObjectURL(preview);
            if (!file) {
              setError(null);
              setPreview(null);
              onFileChange(null);
              return;
            }
            const result = validateImageFile(file, "logo");
            if (!result.ok) {
              setError(result.error);
              setPreview(null);
              onFileChange(null);
              event.target.value = "";
              return;
            }
            setError(null);
            setPreview(URL.createObjectURL(file));
            onFileChange(file);
          }}
        />
      </div>
      <FieldDescription id={`${id}-ayuda`}>
        PNG, JPG o WebP. Máximo {maxImageMegabytes("logo")} MB.
      </FieldDescription>
      {error ? <FieldError id={`${id}-error`}>{error}</FieldError> : null}
    </Field>
  );
}
