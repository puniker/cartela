"use client";

import { useState } from "react";

import { SlugField } from "@/components/business/slug-field";
import { useSlugAvailability } from "@/components/business/use-slug-availability";
import { StatusAlert } from "@/components/common/status-alert";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { ConfirmDialog } from "@/components/common/confirm-dialog";

import { SettingsSection } from "./settings-section";
import { useSettingsSave } from "./use-settings-save";

/** Dirección pública de la carta (slug). La antigua sigue redirigiendo a la nueva. */
export function SlugSection({ businessId, currentSlug, siteUrl }: { businessId: string; currentSlug: string; siteUrl: string }) {
  const [slug, setSlug] = useState(currentSlug);
  const status = useSlugAvailability(slug, { businessId, initialSlug: currentSlug });
  const { pending, state, save, fieldErrors } = useSettingsSave(businessId);

  const host = siteUrl.replace(/^https?:\/\//, "");
  const changed = slug !== currentSlug;
  const canSave = changed && status.state === "available" && !pending;

  return (
    <SettingsSection
      id="ajustes-direccion"
      title="Dirección de la carta"
      description="Es la dirección a la que lleva el QR."
      state={state}
      footer={
        canSave ? (
          <ConfirmDialog
            triggerLabel="Cambiar dirección"
            triggerVariant="default"
            danger={false}
            title="¿Cambiar la dirección de tu carta?"
            description={
              <>
                <p>
                  Pasará de <span className="font-mono break-all">{host}/c/{currentSlug}</span> a{" "}
                  <span className="font-mono break-all">{host}/c/{slug}</span>.
                </p>
                <p className="mt-2">Los QR impresos seguirán funcionando: redirigiremos el enlace antiguo.</p>
              </>
            }
            confirmLabel="Cambiar dirección"
            onConfirm={() =>
              save({ slug }, { successMessage: "Dirección cambiada. El QR del panel ya apunta a la nueva." })
            }
          />
        ) : (
          <Button disabled aria-busy={pending || undefined}>
            {pending ? <Spinner aria-hidden="true" role={undefined} aria-label={undefined} /> : null}
            {pending ? "Guardando…" : "Cambiar dirección"}
          </Button>
        )
      }
    >
      <SlugField
        value={slug}
        onChange={setSlug}
        status={status}
        siteUrl={siteUrl}
        error={fieldErrors.slug}
        id="ajustes-slug"
      />
      <StatusAlert tone="info" title="Tus QR impresos siguen valiendo">
        Si cambias la dirección, la antigua seguirá funcionando y llevará a la nueva. No hace falta volver a imprimir
        los QR que ya tengas en las mesas.
      </StatusAlert>
    </SettingsSection>
  );
}
