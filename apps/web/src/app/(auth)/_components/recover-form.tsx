"use client";

import { useActionState } from "react";

import { StatusAlert } from "@/components/common/status-alert";
import { TextField } from "@/components/forms/fields";
import { SubmitButton } from "@/components/forms/submit-button";
import { initialFormState } from "@/lib/actions";

import { recoverPasswordAction } from "../actions";

export function RecoverForm() {
  const [state, formAction] = useActionState(recoverPasswordAction, initialFormState);

  if (state.ok) return <StatusAlert tone="success">{state.message}</StatusAlert>;

  return (
    <form action={formAction} className="flex flex-col gap-6" noValidate>
      {state.error ? <StatusAlert tone="error">{state.error}</StatusAlert> : null}
      <TextField
        name="email"
        type="email"
        label="Email de tu cuenta"
        autoComplete="email"
        inputMode="email"
        required
        defaultValue={state.values?.email}
        error={state.fieldErrors?.email}
      />
      <SubmitButton pendingLabel="Enviando…" className="w-full">
        Enviar enlace
      </SubmitButton>
    </form>
  );
}
