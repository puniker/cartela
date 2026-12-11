"use client";

import { useState } from "react";

import { Switch } from "@/components/ui/switch";

import { SettingsSection } from "./settings-section";
import { useSettingsSave } from "./use-settings-save";

/** Publicar u ocultar la carta. Se guarda al momento (es reversible). */
export function PublishSection({ businessId, isPublished }: { businessId: string; isPublished: boolean }) {
  const [published, setPublished] = useState(isPublished);
  const { pending, state, save } = useSettingsSave(businessId);

  function change(next: boolean) {
    const previous = published;
    setPublished(next);
    save(
      { is_published: next },
      {
        successMessage: next ? "Carta publicada." : "Carta oculta. Nadie puede verla hasta que la vuelvas a publicar.",
        onError: () => setPublished(previous),
      },
    );
  }

  return (
    <SettingsSection
      id="ajustes-publicacion"
      title="Publicación"
      description="Oculta la carta mientras la preparas o si el local cierra una temporada."
      state={state}
    >
      <div className="flex min-h-11 items-center justify-between gap-4 rounded-lg border p-4">
        <div className="flex min-w-0 flex-col gap-1">
          <p id="ajustes-publicada" className="text-sm font-medium leading-none">
            Carta publicada
          </p>
          <p id="ajustes-publicada-ayuda" className="text-sm text-muted-foreground">
            {published
              ? "Sí: cualquiera con el QR o el enlace puede verla."
              : "No: quien escanee el QR verá un aviso de que la carta no está disponible."}
          </p>
        </div>
        <Switch
          checked={published}
          onCheckedChange={change}
          disabled={pending}
          aria-labelledby="ajustes-publicada"
          aria-describedby="ajustes-publicada-ayuda"
        />
      </div>
    </SettingsSection>
  );
}
