"use client";

import { MIN_PASSWORD_LENGTH } from "@cartela/shared/auth";
import { useActionState } from "react";

import { StatusAlert } from "@/components/common/status-alert";
import { TextField } from "@/components/forms/fields";
import { SubmitButton } from "@/components/forms/submit-button";
import { initialFormState } from "@/lib/actions";

import { resetPasswordAction } from "../actions";

export function ResetForm() {
  const [state, formAction] = useActionState(resetPasswordAction, initialFormState);

  return (
    <form action={formAction} className="flex flex-col gap-6" noValidate>
      {state.error ? <StatusAlert tone="error">{state.error}</StatusAlert> : null}
      <TextField
        name="password"
        type="password"
        label="Nueva contraseña"
        autoComplete="new-password"
        required
        minLength={MIN_PASSWORD_LENGTH}
        hint={`Mínimo ${MIN_PASSWORD_LENGTH} caracteres.`}
        error={state.fieldErrors?.password}
      />
      <TextField
        name="confirm"
        type="password"
        label="Repite la contraseña"
        autoComplete="new-password"
        required
        error={state.fieldErrors?.confirm}
      />
      <SubmitButton pendingLabel="Guardando…" className="w-full">
        Guardar contraseña
      </SubmitButton>
    </form>
  );
}
