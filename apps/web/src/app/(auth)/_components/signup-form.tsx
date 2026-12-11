"use client";

import { MIN_PASSWORD_LENGTH } from "@cartela/shared/auth";
import Link from "next/link";
import { useActionState } from "react";

import { StatusAlert } from "@/components/common/status-alert";
import { CheckboxField, TextField } from "@/components/forms/fields";
import { SubmitButton } from "@/components/forms/submit-button";
import { initialFormState } from "@/lib/actions";
import { EMAIL_EXISTS_MESSAGE } from "@/lib/auth/constants";
import { withNext } from "@/lib/navigation";

import { signupAction } from "../actions";
import { authLinkClass } from "./auth-card";

export function SignupForm({ next, defaultEmail }: { next: string | null; defaultEmail?: string }) {
  const [state, formAction] = useActionState(signupAction, initialFormState);

  return (
    <div className="flex flex-col gap-4">
      {state.message === EMAIL_EXISTS_MESSAGE ? (
        <StatusAlert tone="error">
          Ya existe una cuenta con ese email.{" "}
          <Link href={withNext("/login", next)} className={`${authLinkClass} underline`}>
            Inicia sesión
          </Link>{" "}
          o{" "}
          <Link href="/recuperar" className={`${authLinkClass} underline`}>
            recupera tu contraseña
          </Link>
          .
        </StatusAlert>
      ) : state.error ? (
        <StatusAlert tone="error">{state.error}</StatusAlert>
      ) : null}
      <form action={formAction} className="flex flex-col gap-6" noValidate>
        {next ? <input type="hidden" name="next" value={next} /> : null}
        <TextField
          name="email"
          type="email"
          label="Email"
          autoComplete="email"
          inputMode="email"
          required
          defaultValue={state.values?.email ?? defaultEmail}
          error={state.fieldErrors?.email}
        />
        <TextField
          name="password"
          type="password"
          label="Contraseña"
          autoComplete="new-password"
          required
          minLength={MIN_PASSWORD_LENGTH}
          hint={`Mínimo ${MIN_PASSWORD_LENGTH} caracteres.`}
          error={state.fieldErrors?.password}
        />
        <CheckboxField
          name="privacy"
          required
          error={state.fieldErrors?.privacy}
          label={
            <span className="text-sm text-muted-foreground">
              He leído y acepto la{" "}
              <Link
                href="/privacidad"
                className="rounded-sm font-medium text-foreground underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
              >
                política de privacidad
              </Link>
              .
            </span>
          }
        />
        <SubmitButton pendingLabel="Creando cuenta…" className="w-full">
          Crear cuenta gratis
        </SubmitButton>
      </form>
    </div>
  );
}
