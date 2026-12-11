"use client";

import Link from "next/link";
import { useActionState } from "react";

import { StatusAlert } from "@/components/common/status-alert";
import { TextField } from "@/components/forms/fields";
import { SubmitButton } from "@/components/forms/submit-button";
import { initialFormState } from "@/lib/actions";

import { loginAction } from "../actions";
import { authLinkClass } from "./auth-card";

export function LoginForm({ next }: { next: string | null }) {
  const [state, formAction] = useActionState(loginAction, initialFormState);

  return (
    <div className="flex flex-col gap-4">
      {state.error ? <StatusAlert tone="error">{state.error}</StatusAlert> : null}
      <form action={formAction} className="flex flex-col gap-6" noValidate>
        {next ? <input type="hidden" name="next" value={next} /> : null}
        <TextField
          name="email"
          type="email"
          label="Email"
          autoComplete="email"
          inputMode="email"
          required
          defaultValue={state.values?.email}
          error={state.fieldErrors?.email}
        />
        <div className="flex flex-col gap-1 md:gap-2">
          <TextField
            name="password"
            type="password"
            label="Contraseña"
            autoComplete="current-password"
            required
            error={state.fieldErrors?.password}
          />
          <Link href="/recuperar" className={`${authLinkClass} self-end text-sm`}>
            He olvidado mi contraseña
          </Link>
        </div>
        <SubmitButton pendingLabel="Entrando…" className="w-full">
          Entrar
        </SubmitButton>
      </form>
    </div>
  );
}
