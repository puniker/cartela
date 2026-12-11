import type { ReactNode } from "react";

import { StatusAlert } from "@/components/common/status-alert";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";

import type { SaveState } from "./use-settings-save";

/**
 * Tarjeta de una sección de ajustes (estilo «settings» de shadcn): cabecera, contenido,
 * error del guardado y pie con el botón de guardar. El éxito se anuncia con un toast.
 */
export function SettingsSection({
  id,
  title,
  description,
  state,
  children,
  footer,
}: {
  id: string;
  title: string;
  description?: ReactNode;
  state?: SaveState;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <Card role="region" aria-labelledby={`${id}-titulo`}>
      <CardHeader>
        <CardTitle>
          <h2 id={`${id}-titulo`} className="text-base font-semibold">
            {title}
          </h2>
        </CardTitle>
        {description ? <CardDescription>{description}</CardDescription> : null}
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        {children}
        {state?.status === "error" ? <StatusAlert tone="error">{state.error}</StatusAlert> : null}
      </CardContent>
      {footer ? (
        <CardFooter className="flex-col-reverse gap-2 border-t sm:flex-row sm:justify-end [&>*]:max-sm:w-full">
          {footer}
        </CardFooter>
      ) : null}
    </Card>
  );
}
