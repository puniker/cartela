"use client";

import { ImageUpIcon, Trash2Icon } from "lucide-react";
import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";

import { BusinessAvatar } from "@/app/panel/_components/business-avatar";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { ALLOWED_IMAGE_TYPES, maxImageMegabytes, validateImageFile } from "@/lib/api/files";
import { uploadImage } from "@/lib/api/upload";
import { setBusinessLogoAction } from "@/lib/business/actions";
import { NETWORK_ERROR } from "@/lib/errors";

const HELP_ID = "ajustes-logo-ayuda";
const ERROR_ID = "ajustes-logo-error";

/**
 * Logo del local en «Datos del local» (Pencil euAYZ): avatar de 72 px (logo o iniciales sobre el
 * color del local), «PNG, JPG o WebP, hasta 2 MB» y «Cambiar logo». Se guarda al momento: subida
 * con ticket (`uploadImage`) + `setBusinessLogoAction`, que revalida la carta y refresca el panel.
 */
export function LogoField({
  businessId,
  businessName,
  primaryColor,
  logoPath,
}: {
  businessId: string;
  businessName: string;
  primaryColor: string;
  logoPath: string | null;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const mainButtonRef = useRef<HTMLButtonElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [action, setAction] = useState<"upload" | "remove" | null>(null);
  const hasLogo = logoPath !== null;
  const describedBy = error ? `${HELP_ID} ${ERROR_ID}` : HELP_ID;

  function run(kind: "upload" | "remove", task: () => Promise<{ ok: true } | { ok: false; error: string }>, success: string) {
    setError(null);
    setAction(kind);
    startTransition(async () => {
      try {
        const result = await task();
        if (!result.ok) {
          setError(result.error);
          return;
        }
        toast.success(success);
        mainButtonRef.current?.focus();
      } catch {
        setError(NETWORK_ERROR);
      }
    });
  }

  function onFile(file: File | undefined) {
    if (!file) return;
    const check = validateImageFile(file, "logo");
    if (!check.ok) {
      setError(check.error);
      return;
    }
    run(
      "upload",
      async () => {
        const upload = await uploadImage({ businessId, kind: "logo" }, file);
        return upload.ok ? setBusinessLogoAction(businessId, upload.path) : upload;
      },
      "Logo guardado. Ya sale en tu carta.",
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-4">
        <BusinessAvatar
          business={{ name: businessName, logoPath, primaryColor }}
          className="size-[72px] rounded-[14px] text-[28px]"
        />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <p className="text-[15px] font-bold">Logo</p>
          <p id={HELP_ID} className="text-[13px] text-muted-foreground">
            {`PNG, JPG o WebP, hasta ${maxImageMegabytes("logo")} MB. Mejor cuadrado.`}
          </p>
        </div>
        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
          <Button
            ref={mainButtonRef}
            type="button"
            variant="secondary"
            aria-describedby={describedBy}
            aria-busy={(pending && action === "upload") || undefined}
            disabled={pending}
            onClick={() => inputRef.current?.click()}
            className="flex-1 sm:flex-none"
          >
            {pending && action === "upload" ? (
              <Spinner aria-hidden="true" role={undefined} aria-label={undefined} />
            ) : (
              <ImageUpIcon aria-hidden="true" />
            )}
            {pending && action === "upload" ? "Subiendo…" : hasLogo ? "Cambiar logo" : "Subir logo"}
          </Button>
          {hasLogo ? (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              title="Quitar logo"
              disabled={pending}
              aria-busy={(pending && action === "remove") || undefined}
              onClick={() => run("remove", () => setBusinessLogoAction(businessId, null), "Logo quitado.")}
            >
              {pending && action === "remove" ? (
                <Spinner aria-hidden="true" role={undefined} aria-label={undefined} />
              ) : (
                <Trash2Icon aria-hidden="true" />
              )}
              <span className="sr-only">Quitar logo</span>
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
      </div>
      {error ? <FieldError id={ERROR_ID}>{error}</FieldError> : null}
    </div>
  );
}
