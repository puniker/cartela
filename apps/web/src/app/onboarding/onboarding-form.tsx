"use client";

import { BUSINESS_NAME_MAX_LENGTH, LOCATION_MAX_LENGTH } from "@cartela/shared/business";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";

import { LogoInput } from "@/components/business/logo-input";
import { SlugField } from "@/components/business/slug-field";
import { useSlugAvailability } from "@/components/business/use-slug-availability";
import { StatusAlert } from "@/components/common/status-alert";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/forms/fields";
import { Spinner } from "@/components/ui/spinner";
import { setBusinessLogoAction } from "@/lib/business/actions";
import { slugify } from "@/lib/slug";
import { uploadImage } from "@/lib/api/upload";
import { validateBusinessBasics } from "@/lib/validation";

import { createBusinessAction } from "./actions";

type Step = "form" | "saving" | "uploading";

export function OnboardingForm({ siteUrl }: { siteUrl: string }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const [location, setLocation] = useState("");
  const [logo, setLogo] = useState<File | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [step, setStep] = useState<Step>("form");
  const [, startTransition] = useTransition();

  const slugStatus = useSlugAvailability(slug);
  const busy = step !== "form";

  function onNameChange(value: string) {
    setName(value);
    if (!slugEdited) setSlug(slugify(value));
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const errors = validateBusinessBasics({ name, location });
    if (slugStatus.state === "invalid" || slugStatus.state === "taken") errors.slug = slugStatus.message;
    if (!slug) errors.slug = "Elige la dirección de tu carta.";
    setFieldErrors(errors);
    if (Object.keys(errors).length) {
      setError("Revisa los campos marcados.");
      return;
    }

    startTransition(async () => {
      setStep("saving");
      const result = await createBusinessAction({ name, slug, location });
      if (!result.ok) {
        setFieldErrors(result.fieldErrors ?? {});
        setError(result.error);
        setStep("form");
        return;
      }

      if (logo) {
        setStep("uploading");
        const upload = await uploadImage({ businessId: result.data.businessId, kind: "logo" }, logo);
        const saved = upload.ok ? await setBusinessLogoAction(result.data.businessId, upload.path) : upload;
        if (!saved.ok) {
          // El local ya existe: no bloqueamos; podrá subir el logo desde Ajustes.
          setLogoError(saved.error);
          return;
        }
      }
      router.push("/panel");
    });
  }

  if (logoError) {
    return (
      <div className="flex flex-col gap-4">
        <StatusAlert tone="warning" title="Tu local está creado, pero el logo no se ha podido subir">
          {logoError} Puedes subirlo más tarde desde Ajustes.
        </StatusAlert>
        <Button size="lg" onClick={() => router.push("/panel")} className="w-full">
          Ir al panel
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5" noValidate aria-busy={busy}>
      {error ? <StatusAlert tone="error">{error}</StatusAlert> : null}
      <TextField
        name="name"
        label="Nombre del local"
        required
        maxLength={BUSINESS_NAME_MAX_LENGTH}
        autoComplete="organization"
        value={name}
        onChange={(e) => onNameChange(e.target.value)}
        error={fieldErrors.name}
        disabled={busy}
      />
      <SlugField
        value={slug}
        onChange={(value) => {
          setSlugEdited(true);
          setSlug(value);
        }}
        status={slugStatus}
        siteUrl={siteUrl}
        error={fieldErrors.slug}
      />
      <LogoInput onFileChange={setLogo} />
      <TextField
        name="location"
        label="Ubicación"
        optional
        maxLength={LOCATION_MAX_LENGTH}
        autoComplete="street-address"
        hint="Dirección o zona, por ejemplo «Calle Mayor 3, Donostia»."
        value={location}
        onChange={(e) => setLocation(e.target.value)}
        error={fieldErrors.location}
        disabled={busy}
      />
      <Button type="submit" size="lg" disabled={busy || slugStatus.state === "checking"} className="w-full">
        {busy ? <Spinner aria-hidden="true" role={undefined} aria-label={undefined} /> : null}
        {step === "saving" ? "Creando tu local…" : step === "uploading" ? "Subiendo el logo…" : "Crear mi carta"}
      </Button>
    </form>
  );
}
