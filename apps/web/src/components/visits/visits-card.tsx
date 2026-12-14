import { ShieldCheckIcon } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * Tarjeta de un bloque de Visitas (diseño GzYsO: radio 20, padding 24, título 20; móvil u5dFk:
 * radio 18, padding 16, título 18). `title`/`mobileTitle` y `description`/`mobileDescription`
 * permiten los textos cortos del diseño móvil; `aside` va a la derecha del título (leyenda).
 */
export function VisitsCard({
  id,
  title,
  mobileTitle,
  description,
  mobileDescription,
  aside,
  className,
  children,
}: {
  id: string;
  title: string;
  mobileTitle?: string;
  description?: ReactNode;
  /** `null` = sin subtítulo en móvil. */
  mobileDescription?: ReactNode | null;
  aside?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  const mobileText = mobileDescription === undefined ? description : mobileDescription;
  return (
    <section
      aria-labelledby={id}
      className={cn("flex min-w-0 flex-col gap-3 rounded-[18px] border bg-card p-4 md:gap-4 md:rounded-[20px] md:p-6", className)}
    >
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
        <div className="flex min-w-0 flex-col gap-1 md:gap-0.5">
          <h2 id={id} className="font-display text-lg leading-tight font-bold md:text-xl">
            {mobileTitle ? (
              <>
                <span className="md:hidden">{mobileTitle}</span>
                <span className="max-md:hidden">{title}</span>
              </>
            ) : (
              title
            )}
          </h2>
          {mobileText ? <p className="text-[13px] leading-[18px] text-muted-foreground md:hidden">{mobileText}</p> : null}
          {description ? <p className="text-sm leading-5 text-muted-foreground max-md:hidden">{description}</p> : null}
        </div>
        {aside}
      </div>
      {children}
    </section>
  );
}

/** Pie de privacidad de Visitas (spec §2). */
export function VisitsPrivacyNote() {
  return (
    <p className="flex items-start gap-2 text-xs leading-[17px] text-muted-foreground md:items-center md:text-[13px]">
      <ShieldCheckIcon aria-hidden="true" className="size-4 shrink-0" />
      <span className="md:hidden">Solo cifras agregadas. Sin datos personales ni cookies de seguimiento.</span>
      <span className="max-md:hidden">
        Contamos aperturas de la carta, sin cookies de seguimiento ni datos personales. No se cuentan tus vistas previas
        desde el panel.
      </span>
    </p>
  );
}
