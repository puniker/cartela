import { HourglassIcon } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * Motivo de la insignia («02 · Sistema», Insignia Próximamente):
 * - `in-development`: función que aún no existe (Equipo).
 * - `membership`: función futura de pago (plantillas premium). Hoy se ve igual; cuando exista la
 *   membresía, el texto pasará a ser su nombre.
 */
export type ComingSoonReason = "in-development" | "membership";

export type ComingSoonBadgeProps = {
  reason?: ComingSoonReason;
  /** Texto visible (por defecto «Próximamente»). */
  label?: string;
  className?: string;
};

/**
 * Insignia «Próximamente»: píldora `primary-soft` de 24 px con reloj de arena, Hanken 12/700.
 * Es texto (no un control): el elemento que la contiene decide si navega o no.
 */
export function ComingSoonBadge({ reason = "in-development", label = "Próximamente", className }: ComingSoonBadgeProps) {
  return (
    <span
      data-slot="coming-soon-badge"
      data-reason={reason}
      className={cn(
        "inline-flex h-6 w-fit shrink-0 items-center gap-[5px] rounded-full bg-primary-soft px-2.5 text-xs leading-none font-bold whitespace-nowrap text-on-primary-soft",
        className,
      )}
    >
      <HourglassIcon aria-hidden="true" className="size-[13px] shrink-0" />
      {label}
    </span>
  );
}
