"use client";

import { BUSINESS_NAME_MAX_LENGTH, LOCATION_MAX_LENGTH } from "@cartela/shared/business";
import { ImageIcon } from "lucide-react";
import Link from "next/link";
import { useState, useTransition, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { TextField } from "@/components/forms/fields";
import { Spinner } from "@/components/ui/spinner";
import type { BusinessSummary } from "@/lib/auth/session";
import { NETWORK_ERROR } from "@/lib/errors";
import { updateBusinessSettingsAction } from "@/lib/settings/actions";
import type { BusinessSettingsPatch } from "@/lib/settings/validation";
import { validateBusinessBasics } from "@/lib/validation";

import { SettingsSection } from "./settings-section";
import type { SaveState } from "./use-settings-save";

/** Nombre y ubicación del local. El logo se cambia en Diseño (`/panel/diseno`), junto a la vista previa. */
export function DetailsSection({ business }: { business: BusinessSummary }) {
  const [name, setName] = useState(business.name);
  const [location, setLocation] = useState(business.location ?? "");
  const [state, setState] = useState<SaveState>({ status: "idle" });
  const [pending, startTransition] = useTransition();

  const fieldErrors = state.status === "error" ? state.fieldErrors : {};

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const errors = validateBusinessBasics({ name, location });
    if (Object.keys(errors).length) {
      setState({ status: "error", error: "Revisa los campos marcados.", fieldErrors: errors });
      return;
    }

    const patch: BusinessSettingsPatch = {};
    if (name.trim() !== business.name) patch.name = name;
    if (location.trim() !== (business.location ?? "")) patch.location = location;
    if (Object.keys(patch).length === 0) {
      setState({ status: "error", error: "No hay cambios que guardar.", fieldErrors: {} });
      return;
    }

    setState({ status: "idle" });
    startTransition(async () => {
      try {
        const result = await updateBusinessSettingsAction(business.id, patch);
        if (!result.ok) {
          setState({ status: "error", error: result.error, fieldErrors: result.fieldErrors ?? {} });
          return;
        }
        setState({ status: "saved", message: "Datos del local guardados." });
        toast.success("Datos del local guardados.");
      } catch {
        setState({ status: "error", error: NETWORK_ERROR, fieldErrors: {} });
      }
    });
  }

  return (
    <form onSubmit={onSubmit} noValidate aria-busy={pending}>
      <SettingsSection
        id="ajustes-local"
        title="Datos del local"
        description="El nombre y la ubicación aparecen en la cabecera de la carta y en la hoja del QR."
        state={state}
        footer={
          <Button type="submit" disabled={pending} aria-busy={pending || undefined}>
            {pending ? <Spinner aria-hidden="true" role={undefined} aria-label={undefined} /> : null}
            {pending ? "Guardando…" : "Guardar datos"}
          </Button>
        }
      >
        <TextField
          name="name"
          label="Nombre del local"
          required
          maxLength={BUSINESS_NAME_MAX_LENGTH}
          autoComplete="organization"
          value={name}
          onChange={(e) => setName(e.target.value)}
          error={fieldErrors.name}
          disabled={pending}
        />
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
          disabled={pending}
        />
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <ImageIcon aria-hidden="true" className="size-4 shrink-0" />
          <span>
            El logo se cambia en{" "}
            <Link
              href="/panel/diseno"
              className="rounded-sm font-medium text-foreground underline underline-offset-4 outline-none hover:text-primary focus-visible:ring-[3px] focus-visible:ring-ring"
            >
              Diseño
            </Link>
            , junto a la vista previa de la carta.
          </span>
        </p>
      </SettingsSection>
    </form>
  );
}
