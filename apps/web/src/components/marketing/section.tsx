import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * Piezas comunes de la landing (diseño «03 · Landing y legal», `design/rediseno/export`):
 * contenedor de 1440 px con 64 px de margen en escritorio y 20 px en móvil, y cabecera de sección
 * (antetítulo 13/800, título Bricolage 44/700, entradilla 18/27).
 */

/** Contenedor horizontal de las secciones públicas. */
export function Container({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn("mx-auto w-full max-w-[1440px] px-5 md:px-8 xl:px-16", className)}>{children}</div>;
}

/** Relleno vertical de sección: 40 px en móvil, 96 px en escritorio. */
export const SECTION_PADDING = "py-10 md:py-20 xl:py-24";

/** Clases del título de sección (h2). */
export const SECTION_TITLE =
  "font-display text-[28px] leading-[1.1] font-bold tracking-[-0.6px] text-pretty md:text-[36px] md:tracking-[-1px] xl:text-[44px] xl:tracking-[-1.2px]";

/** Antetítulo de sección («CÓMO FUNCIONA»). En móvil no aparece, como en el diseño. */
export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p className={cn("hidden text-[13px] font-extrabold tracking-[1.2px] text-primary uppercase md:block", className)}>
      {children}
    </p>
  );
}

export type SectionHeaderProps = {
  /** `id` del h2 (la sección lo referencia con `aria-labelledby`). */
  titleId: string;
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  align?: "start" | "center";
  className?: string;
};

export function SectionHeader({ titleId, eyebrow, title, description, align = "start", className }: SectionHeaderProps) {
  const centered = align === "center";
  return (
    <div className={cn("flex flex-col gap-3", centered && "items-center text-center", className)}>
      {eyebrow ? <Eyebrow>{eyebrow}</Eyebrow> : null}
      <h2 id={titleId} className={SECTION_TITLE}>
        {title}
      </h2>
      {description ? (
        <p
          className={cn(
            "text-base leading-6 text-pretty text-muted-foreground md:text-lg md:leading-[27px]",
            centered ? "max-w-[720px]" : "max-w-[640px]",
          )}
        >
          {description}
        </p>
      ) : null}
    </div>
  );
}
