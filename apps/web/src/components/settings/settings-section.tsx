import type { ReactNode } from "react";

import { StatusAlert } from "@/components/common/status-alert";
import { cn } from "@/lib/utils";

import type { SaveState } from "./use-settings-save";

/**
 * Tarjeta de una sección de ajustes (Pencil, «Ajustes del local»): `bg-card`, borde, radio 22 y
 * padding 24; título en `font-display` 20/700 y descripción en `muted-foreground`. Debajo del
 * contenido, el error del guardado y el pie con las acciones (alineadas a la derecha; a lo ancho
 * en móvil). El éxito se anuncia con un toast.
 */
export function SettingsSection({
  id,
  title,
  description,
  state,
  children,
  footer,
  className,
}: {
  id: string;
  title: string;
  description?: ReactNode;
  state?: SaveState;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}) {
  return (
    <section
      aria-labelledby={`${id}-titulo`}
      className={cn("flex min-w-0 flex-col gap-5 rounded-lg border bg-card p-5 sm:p-6", className)}
    >
      <div className="flex flex-col gap-1">
        <h2 id={`${id}-titulo`} className="font-display text-xl leading-tight font-bold">
          {title}
        </h2>
        {description ? <div className="text-sm text-muted-foreground">{description}</div> : null}
      </div>
      {children}
      {state?.status === "error" ? <StatusAlert tone="error">{state.error}</StatusAlert> : null}
      {footer ? (
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end [&>*]:max-sm:w-full">{footer}</div>
      ) : null}
    </section>
  );
}
