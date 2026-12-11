"use client";

import type { ComponentProps } from "react";
import { useFormStatus } from "react-dom";

import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

type SubmitButtonProps = Omit<ComponentProps<typeof Button>, "type" | "asChild"> & {
  /** Texto mientras se envía (por defecto, el mismo). */
  pendingLabel?: string;
};

/** Botón de envío que se desactiva y anuncia el estado mientras el formulario se envía. */
export function SubmitButton({ children, pendingLabel, disabled, ...props }: SubmitButtonProps) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={disabled || pending} aria-busy={pending || undefined} {...props}>
      {pending ? <Spinner aria-hidden="true" role={undefined} aria-label={undefined} /> : null}
      {pending && pendingLabel ? pendingLabel : children}
    </Button>
  );
}
