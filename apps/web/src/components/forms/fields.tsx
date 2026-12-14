import { CheckIcon, TriangleAlertIcon } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

/*
 * Campos de formulario del proyecto sobre los primitivos de shadcn. Misma API que el antiguo
 * `components/ui/field.tsx`: ids `${id}-ayuda` y `${id}-error`, `aria-describedby` y
 * `aria-invalid`. Funcionan con server actions + FormData (controles nativos con `name`).
 */

type FieldShellProps = {
  id: string;
  label: ReactNode;
  hint?: ReactNode;
  error?: string | null;
  optional?: boolean;
  className?: string;
  children: ReactNode;
};

/** Contenedor accesible: label + control + ayuda + error (enlazados por aria-describedby). */
export function FieldShell({ id, label, hint, error, optional, className, children }: FieldShellProps) {
  return (
    <div data-slot="field" className={cn("flex flex-col gap-2", className)}>
      <Label htmlFor={id} className="block leading-snug">
        {label}
        {optional ? <span className="ml-1 font-normal text-muted-foreground">(opcional)</span> : null}
      </Label>
      {children}
      {hint ? (
        <p id={`${id}-ayuda`} className="text-[13px] text-muted-foreground">
          {hint}
        </p>
      ) : null}
      <FieldErrorText id={`${id}-error`} error={error} />
    </div>
  );
}

/** Error de un campo («Campo error» de «02 · Sistema»): icono de aviso + texto en `destructive`. */
function FieldErrorText({ id, error }: { id: string; error?: string | null }) {
  if (!error) return null;
  return (
    <p id={id} className="flex items-start gap-1.5 text-[13px] font-semibold text-destructive">
      <TriangleAlertIcon aria-hidden="true" className="mt-px size-3.5 shrink-0" />
      <span>{error}</span>
    </p>
  );
}

function describedBy(id: string, hint?: ReactNode, error?: string | null): string | undefined {
  const ids = [hint ? `${id}-ayuda` : null, error ? `${id}-error` : null].filter(Boolean);
  return ids.length ? ids.join(" ") : undefined;
}

type TextFieldProps = Omit<ComponentProps<"input">, "id"> & {
  name: string;
  label: ReactNode;
  id?: string;
  hint?: ReactNode;
  error?: string | null;
  optional?: boolean;
  containerClassName?: string;
};

export function TextField({
  name,
  id = `campo-${name}`,
  label,
  hint,
  error,
  optional,
  containerClassName,
  className,
  ...props
}: TextFieldProps) {
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} optional={optional} className={containerClassName}>
      <Input
        id={id}
        name={name}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, hint, error)}
        className={className}
        {...props}
      />
    </FieldShell>
  );
}

type TextAreaFieldProps = Omit<ComponentProps<"textarea">, "id"> & {
  name: string;
  label: ReactNode;
  id?: string;
  hint?: ReactNode;
  error?: string | null;
  optional?: boolean;
  containerClassName?: string;
};

export function TextAreaField({
  name,
  id = `campo-${name}`,
  label,
  hint,
  error,
  optional,
  containerClassName,
  className,
  rows = 3,
  ...props
}: TextAreaFieldProps) {
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} optional={optional} className={containerClassName}>
      <Textarea
        id={id}
        name={name}
        rows={rows}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, hint, error)}
        className={className}
        {...props}
      />
    </FieldShell>
  );
}

type SelectFieldProps = Omit<ComponentProps<"select">, "id" | "size"> & {
  name: string;
  label: ReactNode;
  id?: string;
  hint?: ReactNode;
  error?: string | null;
  containerClassName?: string;
};

/** Select nativo (sin JS extra) con el estilo de shadcn (`NativeSelect`). */
export function SelectField({
  name,
  id = `campo-${name}`,
  label,
  hint,
  error,
  containerClassName,
  className,
  children,
  ...props
}: SelectFieldProps) {
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} className={containerClassName}>
      <NativeSelect
        id={id}
        name={name}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, hint, error)}
        wrapperClassName="w-full"
        className={className}
        {...props}
      >
        {children}
      </NativeSelect>
    </FieldShell>
  );
}

type CheckboxFieldProps = Omit<ComponentProps<"input">, "id" | "type"> & {
  name: string;
  label: ReactNode;
  id?: string;
  error?: string | null;
};

/**
 * Checkbox con el aspecto del Checkbox de shadcn, pero sobre `<input type="checkbox">` nativo:
 * envía `name`/`value` en FormData, respeta `required` y mantiene la API de `onChange`.
 * Área táctil: toda la fila (label envolvente) mide al menos 44 px en móvil.
 */
export function CheckboxField({ name, id = `campo-${name}`, label, error, className, ...props }: CheckboxFieldProps) {
  return (
    <div data-slot="field" className={cn("flex flex-col gap-1", className)}>
      <Label
        htmlFor={id}
        className="min-h-11 cursor-pointer gap-3 py-1 leading-snug font-normal md:min-h-9"
      >
        <span className="relative inline-flex size-6 shrink-0">
          <input
            id={id}
            name={name}
            type="checkbox"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${id}-error` : undefined}
            className={cn(
              "peer size-6 shrink-0 cursor-pointer appearance-none rounded-sm border-2 border-input bg-card transition-[background-color,border-color,box-shadow] outline-none",
              "focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-offset-2",
              "checked:border-primary checked:bg-primary",
              "disabled:cursor-not-allowed disabled:opacity-50",
              "aria-invalid:border-destructive",
            )}
            {...props}
          />
          <CheckIcon
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 m-auto size-4 text-primary-foreground opacity-0 peer-checked:opacity-100"
          />
        </span>
        <span>{label}</span>
      </Label>
      <FieldErrorText id={`${id}-error`} error={error} />
    </div>
  );
}
