import type { AppLanguage } from "@cartela/shared/languages";

import { cn } from "@/lib/utils";

/** Código del idioma en una pastilla («EN»), decorativo: el nombre del idioma va al lado. */
export function LanguageCode({ lang, active = true, className }: { lang: AppLanguage; active?: boolean; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex h-7 w-10 shrink-0 items-center justify-center rounded-[6px] text-xs font-extrabold uppercase",
        active ? "bg-primary-soft text-on-primary-soft" : "bg-muted text-muted-foreground",
        className,
      )}
    >
      {lang}
    </span>
  );
}

/**
 * Barra de progreso de traducción (8 px): verde si está completa, amarilla si falta algo.
 * Decorativa: el texto de al lado («Faltan 6», «26 de 32 platos traducidos») da el dato.
 */
export function ProgressBar({ percent, className }: { percent: number; className?: string }) {
  const value = Math.max(0, Math.min(100, percent));
  return (
    <span aria-hidden="true" className={cn("block h-2 overflow-hidden rounded-full bg-muted", className)}>
      <span
        className={cn("block h-full rounded-full", value >= 100 ? "bg-success" : value > 0 ? "bg-brand-accent" : "bg-transparent")}
        style={{ width: `${value}%` }}
      />
    </span>
  );
}
