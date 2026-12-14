import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * Cabecera de página del panel («Cabecera página» del diseño): h1 en `font-display` (30 px en
 * móvil, 34 px desde `xl`), subtítulo en `muted-foreground` y acciones a la derecha (debajo en
 * móvil). `badge`: insignia junto al título (p. ej. `ComingSoonBadge`).
 */
export function PageHeader({
  title,
  description,
  badge,
  actions,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  badge?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("flex flex-col gap-4 md:flex-row md:items-end md:justify-between", className)}>
      <div className="flex min-w-0 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h1 className="font-display text-[30px] leading-tight font-bold xl:text-[34px]">{title}</h1>
          {badge}
        </div>
        {description ? <div className="max-w-3xl text-base text-pretty text-muted-foreground">{description}</div> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-3">{actions}</div> : null}
    </header>
  );
}
