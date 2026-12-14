"use client";

import { CircleAlertIcon, EyeIcon, EyeOffIcon } from "lucide-react";
import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";

import { FieldShell } from "@/components/forms/fields";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

import { passwordStrength } from "./password-strength";

/*
 * Campos de las pantallas de acceso y del onboarding («Campo» de «02 · Sistema»): los de
 * `components/forms` más lo que pide el diseño dentro de la caja: el icono de error a la
 * derecha y, en las contraseñas, el botón de mostrar/ocultar y el indicador de fuerza.
 * Mismos ids (`${id}-ayuda`, `${id}-error`), `aria-describedby` y `aria-invalid`.
 */

type BaseProps = Omit<ComponentProps<"input">, "id"> & {
  name: string;
  label: ReactNode;
  id?: string;
  hint?: ReactNode;
  error?: string | null;
  optional?: boolean;
  containerClassName?: string;
};

function describedBy(id: string, hint: ReactNode, error?: string | null): string | undefined {
  const ids = [hint ? `${id}-ayuda` : null, error ? `${id}-error` : null].filter(Boolean);
  return ids.length ? ids.join(" ") : undefined;
}

/** Campo de texto con el icono de error dentro de la caja (decorativo: el error va debajo en texto). */
export function AuthTextField({
  name,
  id = `campo-${name}`,
  label,
  hint,
  error,
  optional,
  containerClassName,
  className,
  ...props
}: BaseProps) {
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} optional={optional} className={containerClassName}>
      <div className="relative">
        <Input
          id={id}
          name={name}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(id, hint, error)}
          className={cn(error && "pr-11", className)}
          {...props}
        />
        {error ? (
          <CircleAlertIcon
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 right-3.5 size-[18px] -translate-y-1/2 text-destructive"
          />
        ) : null}
      </div>
    </FieldShell>
  );
}

/**
 * Contraseña con botón «Mostrar/Ocultar» (44 px, `aria-pressed`). Con `showStrength`, la ayuda
 * pasa a ser el indicador de fuerza (texto + 4 tramos) y se actualiza al escribir.
 */
export function PasswordField({
  name,
  id = `campo-${name}`,
  label,
  hint,
  error,
  containerClassName,
  className,
  showStrength = false,
  onChange,
  ...props
}: Omit<BaseProps, "type" | "optional"> & { showStrength?: boolean }) {
  const [visible, setVisible] = useState(false);
  const [value, setValue] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const strength = showStrength ? passwordStrength(value) : null;
  const help = strength ? strength.label : hint;

  // Las server actions de formulario vacían los campos al terminar (`requestFormReset`): el
  // indicador tiene que volver a «vacío» con ellos (el reset no dispara `onChange`).
  useEffect(() => {
    const form = inputRef.current?.form;
    if (!form || !showStrength) return;
    const onReset = () => setValue("");
    form.addEventListener("reset", onReset);
    return () => form.removeEventListener("reset", onReset);
  }, [showStrength]);

  return (
    <FieldShell id={id} label={label} hint={help} error={error} className={containerClassName}>
      <div className="relative">
        <Input
          ref={inputRef}
          id={id}
          name={name}
          type={visible ? "text" : "password"}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(id, help, error)}
          className={cn("pr-13", className)}
          onChange={(event) => {
            if (showStrength) setValue(event.target.value);
            onChange?.(event);
          }}
          {...props}
        />
        <button
          type="button"
          aria-pressed={visible}
          aria-controls={id}
          aria-label={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
          onClick={() => setVisible((v) => !v)}
          className={cn(
            "absolute top-1/2 right-0.5 flex size-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-[10px] text-muted-foreground transition-colors hover:text-foreground",
            "outline-none focus-visible:ring-[3px] focus-visible:ring-ring",
            error && "text-destructive hover:text-destructive",
          )}
        >
          {/* Con error el diseño pinta el aviso en lugar del ojo; aquí el botón sigue siendo el
              de mostrar/ocultar (en rojo) para no perder la función. */}
          {visible ? (
            <EyeOffIcon aria-hidden="true" className="size-[18px]" />
          ) : (
            <EyeIcon aria-hidden="true" className="size-[18px]" />
          )}
        </button>
      </div>
      {strength ? <StrengthMeter level={strength.level} ok={strength.ok} /> : null}
    </FieldShell>
  );
}

/** 4 tramos de 6 px (decorativo: el nivel ya está en la ayuda, enlazada al campo). */
function StrengthMeter({ level, ok }: { level: number; ok: boolean }) {
  return (
    <div aria-hidden="true" className="order-last flex gap-1.5">
      {[1, 2, 3, 4].map((step) => (
        <span
          key={step}
          className={cn(
            "h-1.5 flex-1 rounded-[3px]",
            step <= level ? (ok ? "bg-success" : "bg-destructive") : "bg-border",
          )}
        />
      ))}
    </div>
  );
}
