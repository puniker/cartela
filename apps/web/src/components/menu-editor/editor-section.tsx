import type { ReactNode } from "react";

import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { cn } from "@/lib/utils";

/** Bloque de las pantallas de edición (Información, Precio, Foto...): Card con título `h2`. */
export function EditorSection({
  id,
  title,
  description,
  children,
  className,
}: {
  /** Base de los ids del título y la descripción. */
  id: string;
  title: string;
  description?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const titleId = `${id}-titulo`;
  const descriptionId = description ? `${id}-descripcion` : undefined;
  return (
    <section aria-labelledby={titleId} aria-describedby={descriptionId}>
      <Card className={cn("gap-5 py-5 sm:py-6", className)}>
        <CardHeader className="px-4 sm:px-6">
          <h2 id={titleId} className="leading-none font-semibold">
            {title}
          </h2>
          {description ? <CardDescription id={descriptionId}>{description}</CardDescription> : null}
        </CardHeader>
        <CardContent className="flex flex-col gap-5 px-4 sm:px-6">{children}</CardContent>
      </Card>
    </section>
  );
}
