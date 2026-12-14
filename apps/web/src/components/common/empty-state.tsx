import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export type EmptyStateProps = {
  title: ReactNode;
  description?: ReactNode;
  /** Ilustración o icono. Por defecto, la de «02 · Sistema» (carta en blanco con un «+»). */
  illustration?: ReactNode;
  /** Botones (p. ej. un `Button` primario). */
  actions?: ReactNode;
  /** Nivel del título (por defecto `h2`). */
  headingLevel?: "h2" | "h3";
  className?: string;
};

/**
 * «Estado vacío» de «02 · Sistema»: tarjeta `card` con borde discontinuo de 1,5 px, radio r-lg,
 * ilustración, título en `font-display` 24/700, texto 16 y acciones centradas.
 */
export function EmptyState({
  title,
  description,
  illustration,
  actions,
  headingLevel: Heading = "h2",
  className,
}: EmptyStateProps) {
  return (
    <section
      data-slot="empty-state"
      className={cn(
        "flex flex-col items-center gap-4 rounded-lg border-[1.5px] border-dashed bg-card px-6 py-10 text-center md:px-8",
        className,
      )}
    >
      {illustration === undefined ? <EmptyMenuIllustration /> : illustration}
      <Heading className="font-display text-2xl leading-tight font-bold text-balance">{title}</Heading>
      {description ? (
        <div className="max-w-[25rem] text-base leading-relaxed text-pretty text-muted-foreground">{description}</div>
      ) : null}
      {actions ? <div className="flex flex-wrap items-center justify-center gap-3">{actions}</div> : null}
    </section>
  );
}

/** Ilustración del estado vacío: dos cartas (una girada) con líneas y un «+» en el acento. */
export function EmptyMenuIllustration({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 96" width="120" height="96" aria-hidden="true" focusable="false" className={cn("shrink-0", className)}>
      <rect x="44" y="2" width="64" height="84" rx="10" transform="rotate(8 44 2)" className="fill-primary-soft" />
      <rect x="29" y="7" width="62" height="82" rx="9" strokeWidth="2" className="fill-card stroke-primary" />
      <rect x="40" y="22" width="40" height="5" rx="2.5" className="fill-primary" />
      <rect x="40" y="35" width="28" height="5" rx="2.5" className="fill-border-strong" />
      <rect x="40" y="48" width="40" height="5" rx="2.5" className="fill-border-strong" />
      <rect x="40" y="61" width="28" height="5" rx="2.5" className="fill-border-strong" />
      <circle cx="88" cy="80" r="13" className="fill-brand-accent" />
      <path d="M88 74v12M82 80h12" strokeWidth="2.5" strokeLinecap="round" className="stroke-on-brand-accent" />
    </svg>
  );
}
