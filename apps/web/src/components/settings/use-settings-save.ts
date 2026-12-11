"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { NETWORK_ERROR } from "@/lib/errors";
import { updateBusinessSettingsAction } from "@/lib/settings/actions";
import type { BusinessSettingsPatch, SettingsColumn } from "@/lib/settings/validation";

export type SaveState =
  | { status: "idle" }
  | { status: "saved"; message: string }
  | { status: "error"; error: string; fieldErrors: Partial<Record<SettingsColumn, string>> };

/**
 * Guarda una sección de ajustes con la server action y expone el estado para la UI.
 * `pending` sirve para desactivar el botón y evitar dobles envíos. El éxito se anuncia con un
 * toast de sonner; los errores quedan en `state` para mostrarlos junto a la sección.
 */
export function useSettingsSave(businessId: string) {
  const [pending, startTransition] = useTransition();
  const [state, setState] = useState<SaveState>({ status: "idle" });

  function save(
    patch: BusinessSettingsPatch,
    options: { successMessage?: string; onSuccess?: () => void | Promise<void>; onError?: () => void } = {},
  ) {
    setState({ status: "idle" });
    startTransition(async () => {
      try {
        const result = await updateBusinessSettingsAction(businessId, patch);
        if (result.ok) {
          await options.onSuccess?.();
          const message = options.successMessage ?? "Cambios guardados.";
          setState({ status: "saved", message });
          toast.success(message);
        } else {
          options.onError?.();
          setState({ status: "error", error: result.error, fieldErrors: result.fieldErrors ?? {} });
        }
      } catch {
        options.onError?.();
        setState({ status: "error", error: NETWORK_ERROR, fieldErrors: {} });
      }
    });
  }

  const fieldErrors = state.status === "error" ? state.fieldErrors : {};
  return { pending, state, save, fieldErrors };
}
