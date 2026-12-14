"use client";

import { MIN_PASSWORD_LENGTH } from "@cartela/shared/auth";
import Link from "next/link";
import { useActionState } from "react";

import { StatusAlert } from "@/components/common/status-alert";
import { CheckboxField } from "@/components/forms/fields";
import { SubmitButton } from "@/components/forms/submit-button";
import { initialFormState } from "@/lib/actions";
import { EMAIL_EXISTS_MESSAGE } from "@/lib/auth/constants";
import { withNext } from "@/lib/navigation";

import { signupAction } from "../actions";
import { AuthTextField, PasswordField } from "./auth-fields";
import { authLinkClass } from "./auth-screen";

export function SignupForm({ next, defaultEmail }: { next: string | null; defaultEmail?: string }) {
  const [state, formAction] = useActionState(signupAction, initialFormState);
  const emailExists = state.message === EMAIL_EXISTS_MESSAGE;

  return (
    <form action={formAction} className="flex flex-1 flex-col gap-[18px] lg:gap-5" noValidate>
      {emailExists ? (
        <StatusAlert tone="error" title="Ya hay una cuenta con este email" className="border-[1.5px] border-destructive">
          <p className="text-foreground">
            ¿Es tuya? Entra con tu contraseña o{" "}
            <Link href="/recuperar" className="font-bold text-primary underline underline-offset-4">
              recupérala
            </Link>
            .
          </p>
          <Link href={withNext("/login", next)} className={`${authLinkClass} -my-2 text-sm`}>
            Ir a entrar
          </Link>
        </StatusAlert>
      ) : state.error ? (
        <StatusAlert tone="error">{state.error}</StatusAlert>
      ) : null}
      {next ? <input type="hidden" name="next" value={next} /> : null}
      <AuthTextField
        name="email"
        type="email"
        label="Email"
        autoComplete="email"
        inputMode="email"
        placeholder="tu@email.com"
        required
        defaultValue={state.values?.email ?? defaultEmail}
        error={emailExists ? "Este email ya está registrado." : state.fieldErrors?.email}
      />
      <PasswordField
        name="password"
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
          <span className="text-sm leading-5 text-muted-foreground">
            Acepto la{" "}
            <Link href="/privacidad" className="font-bold text-primary underline underline-offset-4">
              política de privacidad
            </Link>
            .
          </span>
        }
      />
      <SubmitButton pendingLabel="Creando cuenta…" className="mt-auto w-full">
        Crear cuenta
      </SubmitButton>
    </form>
  );
}
