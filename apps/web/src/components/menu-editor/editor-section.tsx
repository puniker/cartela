import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * Bloque de la pantalla de edición («Foto», «Nombre y descripción», «Precio y categoría»…):
 * tarjeta `card` con borde y radio r-lg, título `h2` en `font-display` 22 y texto de ayuda.
 * `aside`: a la derecha del título (p. ej. «1 marcado»).
 */
export function EditorSection({
  id,
  title,
  description,
  aside,
  children,
  className,
  titleClassName,
}: {
  /** Base de los ids del título y la descripción. */
  id: string;
  title: string;
  description?: ReactNode;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
  titleClassName?: string;
}) {
  const titleId = `${id}-titulo`;
  const descriptionId = description ? `${id}-descripcion` : undefined;
  return (
    <section
      id={id}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      className={cn("flex flex-col gap-4 rounded-lg border bg-card p-5 md:p-6", className)}
    >
      <div className="flex flex-col gap-1">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id={titleId} className={cn("font-display text-[22px] leading-tight font-bold", titleClassName)}>
            {title}
          </h2>
          {aside}
        </div>
        {description ? (
          <p id={descriptionId} className="text-sm text-pretty text-muted-foreground">
            {description}
          </p>
        ) : null}
      </div>
      {children}
    </section>
  );
}
