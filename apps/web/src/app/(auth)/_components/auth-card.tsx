import type { ReactNode } from "react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

/**
 * Card de las pantallas de acceso: título (`<h1>`, CardTitle de shadcn es un `div`),
 * descripción opcional y contenido.
 */
export function AuthCard({
  title,
  description,
  children,
  centered = true,
}: {
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  centered?: boolean;
}) {
  return (
    <Card>
      <CardHeader className={cn(centered && "text-center")}>
        <CardTitle>
          <h1 className="text-2xl leading-tight font-semibold tracking-tight">{title}</h1>
        </CardTitle>
        {description ? <CardDescription className="text-balance">{description}</CardDescription> : null}
      </CardHeader>
      {children ? <CardContent className="flex flex-col gap-6">{children}</CardContent> : null}
    </Card>
  );
}

/** Enlace secundario de texto con el estilo de shadcn y zona táctil de 44 px en móvil. */
export const authLinkClass =
  "inline-flex min-h-11 items-center rounded-sm font-medium text-foreground underline-offset-4 outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring md:min-h-0";
