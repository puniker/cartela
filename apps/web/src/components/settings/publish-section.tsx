"use client";

import { useState } from "react";

import { Switch } from "@/components/ui/switch";

import { SettingsSection } from "./settings-section";
import { useSettingsSave } from "./use-settings-save";

/** «Publicación» (Pencil euAYZ): publicar u ocultar la carta. Se guarda al momento (es reversible). */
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
    <SettingsSection id="ajustes-publicacion" title="Publicación" state={state}>
      <div className="flex flex-col gap-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex min-w-0 flex-col gap-1">
            <p id="ajustes-publicada" className="text-[15px] font-bold">
              Carta publicada
            </p>
            <p id="ajustes-publicada-ayuda" className="text-sm text-muted-foreground">
              {published
                ? "Cualquiera con el QR o el enlace puede verla."
                : "Oculta: quien escanee el QR verá un aviso de que la carta no está disponible."}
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
        <p className="text-[13px] text-muted-foreground">
          Ocúltala mientras la preparas o si cerráis una temporada. Quien escanee verá un aviso amable.
        </p>
      </div>
    </SettingsSection>
  );
}
