"use client";

import Link from "next/link";
import { useActionState } from "react";

import { StatusAlert } from "@/components/common/status-alert";
import { SubmitButton } from "@/components/forms/submit-button";
import { initialFormState } from "@/lib/actions";

import { loginAction } from "../actions";
import { AuthTextField, PasswordField } from "./auth-fields";
import { authLinkClass } from "./auth-screen";

export function LoginForm({ next }: { next: string | null }) {
  const [state, formAction] = useActionState(loginAction, initialFormState);

  return (
    <form action={formAction} className="flex flex-col gap-[18px] lg:gap-5" noValidate>
      {state.error ? <StatusAlert tone="error">{state.error}</StatusAlert> : null}
      {next ? <input type="hidden" name="next" value={next} /> : null}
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
      <div className="flex flex-col gap-1">
        <PasswordField
          name="password"
          label="Contraseña"
          autoComplete="current-password"
          required
          error={state.fieldErrors?.password}
        />
        <Link href="/recuperar" className={`${authLinkClass} self-end text-[15px]`}>
          ¿Has olvidado la contraseña?
        </Link>
      </div>
      <SubmitButton pendingLabel="Entrando…" className="w-full">
        Entrar
      </SubmitButton>
    </form>
  );
}
