"use client";

import { MIN_PASSWORD_LENGTH } from "@cartela/shared/auth";
import { useActionState } from "react";

import { StatusAlert } from "@/components/common/status-alert";
import { SubmitButton } from "@/components/forms/submit-button";
import { initialFormState } from "@/lib/actions";

import { resetPasswordAction } from "../actions";
import { PasswordField } from "./auth-fields";

export function ResetForm() {
  const [state, formAction] = useActionState(resetPasswordAction, initialFormState);

  return (
    <form action={formAction} className="flex flex-1 flex-col gap-[18px] lg:gap-5" noValidate>
      {state.error ? <StatusAlert tone="error">{state.error}</StatusAlert> : null}
      <PasswordField
        name="password"
        label="Contraseña nueva"
        autoComplete="new-password"
        required
        minLength={MIN_PASSWORD_LENGTH}
        showStrength
        error={state.fieldErrors?.password}
      />
      <PasswordField
        name="confirm"
        label="Repite la contraseña"
        autoComplete="new-password"
        required
        error={state.fieldErrors?.confirm}
      />
      <SubmitButton pendingLabel="Guardando…" className="mt-auto w-full">
        Guardar y entrar
      </SubmitButton>
    </form>
  );
}
