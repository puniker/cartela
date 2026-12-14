import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * Contenido de una pantalla de acceso (dentro de `AuthShell`): título (`<h1>` en Bricolage),
 * subtítulo opcional y el resto en columna. En móvil ocupa el alto disponible para que el
 * botón principal pueda ir al pie (`mt-auto`), como en el diseño.
 */
export function AuthScreen({
  title,
  description,
  children,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-1 flex-col gap-[18px] lg:gap-5", className)}>
      <div className="flex flex-col gap-1.5">
        <h1 className="font-display text-[30px] leading-[1.1] font-bold text-balance text-foreground lg:text-[34px]">
          {title}
        </h1>
        {description ? <p className="text-base leading-snug text-muted-foreground">{description}</p> : null}
      </div>
      {children}
    </div>
  );
}

/** Enlace de texto de las pantallas de acceso (`primary`, negrita) con zona táctil de 44 px. */
export const authLinkClass =
  "inline-flex min-h-11 items-center rounded-sm font-bold text-primary underline-offset-4 hover:underline";

/** Línea final «¿Aún no tienes cuenta? Crea tu carta gratis», centrada. */
export function AuthFooterLink({ children }: { children: ReactNode }) {
  return <p className="flex flex-wrap items-center justify-center gap-x-1.5 text-[15px] text-muted-foreground">{children}</p>;
}
