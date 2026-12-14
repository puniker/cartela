import { CheckIcon } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export const ONBOARDING_STEPS = ["Tu local", "Logo", "Dónde estáis"] as const;
export type OnboardingStep = 1 | 2 | 3;

/** Pasos de la barra superior de escritorio: píldora activa, hechos con ✓ en verde. */
export function OnboardingStepper({ step, className }: { step: OnboardingStep; className?: string }) {
  return (
    <ol aria-label="Pasos para crear tu carta" className={cn("flex items-center gap-2", className)}>
      {ONBOARDING_STEPS.map((label, index) => {
        const n = (index + 1) as OnboardingStep;
        const done = n < step;
        const current = n === step;
        return (
          <li key={label} className="flex items-center gap-2">
            {index > 0 ? (
              <span aria-hidden="true" className={cn("h-0.5 w-7 rounded-full", done || current ? "bg-success" : "bg-border")} />
            ) : null}
            <span
              aria-current={current ? "step" : undefined}
              className={cn(
                "flex items-center gap-2 rounded-full py-1.5 pr-3 pl-1.5 text-sm",
                current ? "bg-primary-soft font-bold text-on-primary-soft" : done ? "font-semibold text-foreground" : "font-semibold text-muted-foreground",
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  "flex size-7 items-center justify-center rounded-full text-[13px] font-extrabold",
                  current ? "bg-primary text-primary-foreground" : done ? "bg-success text-success-foreground" : "bg-muted text-muted-foreground",
                )}
              >
                {done ? <CheckIcon className="size-4" strokeWidth={3} /> : n}
              </span>
              <span className="sr-only">Paso {n}: </span>
              {label}
              {done ? <span className="sr-only"> (hecho)</span> : null}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** Barra de progreso móvil: botón de volver (opcional), 3 tramos y «Paso N de 3». */
export function OnboardingMobileProgress({ step, leading }: { step: OnboardingStep; leading?: ReactNode }) {
  return (
    <div className="flex min-h-[60px] items-center gap-3 py-2">
      {leading}
      <div aria-hidden="true" className="flex flex-1 gap-1.5">
        {ONBOARDING_STEPS.map((label, index) => (
          <span key={label} className={cn("h-1.5 flex-1 rounded-[3px]", index < step ? "bg-primary" : "bg-border")} />
        ))}
      </div>
      <p className="text-[13px] font-bold text-muted-foreground">
        Paso {step} de {ONBOARDING_STEPS.length}
      </p>
    </div>
  );
}
