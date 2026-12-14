"use client";

import { MailCheckIcon, SendIcon } from "lucide-react";
import { useActionState } from "react";

import { StatusAlert } from "@/components/common/status-alert";
import { SubmitButton } from "@/components/forms/submit-button";
import { initialFormState } from "@/lib/actions";

import { recoverPasswordAction } from "../actions";
import { AuthTextField } from "./auth-fields";

export function RecoverForm() {
  const [state, formAction] = useActionState(recoverPasswordAction, initialFormState);

  return (
    <form action={formAction} className="flex flex-col gap-[18px] lg:gap-5" noValidate>
      {state.error ? <StatusAlert tone="error">{state.error}</StatusAlert> : null}
      <AuthTextField
        name="email"
        type="email"
        label="Email"
        autoComplete="email"
        inputMode="email"
        placeholder="tu@email.com"
        required
        defaultValue={state.values?.email}
        error={state.fieldErrors?.email}
      />
      <SubmitButton pendingLabel="Enviando…" className="w-full">
        <SendIcon aria-hidden="true" />
        {state.ok ? "Enviar otra vez" : "Enviar enlace"}
      </SubmitButton>
      {state.ok ? (
        <div role="status" className="flex gap-3 rounded-md bg-success-soft p-4">
          <MailCheckIcon aria-hidden="true" className="mt-px size-[22px] shrink-0 text-success" />
          <div className="flex flex-col gap-1">
            <p className="text-[15px] font-bold text-success">Revisa tu correo</p>
            <p className="text-sm leading-5 text-foreground">{state.message} Mira también en la carpeta de spam.</p>
          </div>
        </div>
      ) : null}
    </form>
  );
}
